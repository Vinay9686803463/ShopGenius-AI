import nodemailer from 'nodemailer'
import { Notification, User } from '../models/index.js'

function money(paise) { return `₹${(Number(paise || 0) / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` }

export function emailNotificationsEnabled() {
  return process.env.EMAIL_NOTIFICATIONS_ENABLED === 'true' && Boolean(process.env.SMTP_HOST) && Boolean(process.env.SMTP_USER) && Boolean(process.env.SMTP_PASS) && Boolean(process.env.EMAIL_FROM)
}

function getTransporter() {
  if (!emailNotificationsEnabled()) return null
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
  })
}

function wrap(title, body) {
  return `<!doctype html><html><body style="margin:0;padding:0;background:#f5f6f8;font-family:DM Sans,Arial,sans-serif;color:#24272c"><div style="max-width:640px;margin:0 auto;padding:24px"><div style="background:#173d37;color:#fff;padding:18px 24px;border-radius:12px 12px 0 0"><strong>ShopGenius AI</strong></div><div style="background:#fff;padding:24px;border:1px solid #e8e9ea;border-top:0;border-radius:0 0 12px 12px"><h1 style="font-size:22px;margin:0 0 12px;color:#263631">${title}</h1>${body}<p style="font-size:12px;color:#9a9ea4;margin-top:24px">Need help? Contact ShopGenius support. All prices are in INR (₹).</p></div></div></body></html>`
}

export function renderTemplate(template, payload = {}) {
  const order = payload.order || {}
  const items = (order.items || []).map((item) => `<li>${item.name || 'Product'} × ${item.quantity} — ${money(item.pricePaise)}</li>`).join('')
  switch (template) {
    case 'order_confirmation':
      return wrap('Order confirmed', `<p>Your order <b>#${String(order._id || '').slice(-8).toUpperCase()}</b> has been confirmed.</p><ul>${items}</ul><p><b>Total:</b> ${money(order.totalPaise)}</p><p>Estimated delivery: ${order.estimatedDeliveryDate ? new Date(order.estimatedDeliveryDate).toLocaleDateString('en-IN') : 'to be updated'} (estimate).</p>`)
    case 'payment_confirmation':
      return wrap('Payment confirmed', `<p>Payment for order <b>#${String(order._id || '').slice(-8).toUpperCase()}</b> was successful.</p><p><b>Amount:</b> ${money(order.totalPaise)}</p>`)
    case 'order_shipped':
      return wrap('Your order has shipped', `<p>Order <b>#${String(order._id || '').slice(-8).toUpperCase()}</b> has been shipped.</p><ul>${items}</ul>`)
    case 'out_for_delivery':
      return wrap('Out for delivery', `<p>Order <b>#${String(order._id || '').slice(-8).toUpperCase()}</b> is out for delivery.</p>`)
    case 'order_delivered':
      return wrap('Order delivered', `<p>Order <b>#${String(order._id || '').slice(-8).toUpperCase()}</b> has been delivered.</p>`)
    case 'order_cancelled':
      return wrap('Order cancelled', `<p>Order <b>#${String(order._id || '').slice(-8).toUpperCase()}</b> has been cancelled.</p>${payload.reason ? `<p>Reason: ${payload.reason}</p>` : ''}`)
    case 'return_approved':
      return wrap('Return approved', `<p>Your return request for order <b>#${String(order._id || '').slice(-8).toUpperCase()}</b> has been approved.</p>`)
    case 'return_rejected':
      return wrap('Return rejected', `<p>Your return request for order <b>#${String(order._id || '').slice(-8).toUpperCase()}</b> was rejected.</p>${payload.reason ? `<p>Reason: ${payload.reason}</p>` : ''}`)
    case 'refund_confirmed':
      return wrap('Refund confirmed', `<p>A refund of <b>${money(payload.amountPaise || order.totalPaise)}</b> has been processed for order <b>#${String(order._id || '').slice(-8).toUpperCase()}</b>.</p>${payload.reference ? `<p>Reference: ${payload.reference}</p>` : ''}`)
    case 'replacement_dispatched':
      return wrap('Replacement dispatched', `<p>A replacement for order <b>#${String(order._id || '').slice(-8).toUpperCase()}</b> has been dispatched.</p>`)
    case 'replacement_completed':
      return wrap('Replacement completed', `<p>The replacement process for order <b>#${String(order._id || '').slice(-8).toUpperCase()}</b> is complete.</p>`)
    default:
      return wrap('ShopGenius AI notification', `<p>${payload.message || 'You have a new update.'}</p>`)
  }
}

export async function queueEmail({ userId, to, subject, template, eventKey, payload = {} }) {
  try {
    const existing = await Notification.findOne({ eventKey })
    if (existing) return existing
    const notification = await Notification.create({ user: userId, to, subject, template, eventKey, payload, status: 'pending' })
    await attemptDelivery(notification)
    return notification
  } catch (error) {
    if (error && error.code === 11000) {
      return Notification.findOne({ eventKey })
    }
    throw error
  }
}

export async function attemptDelivery(notification) {
  const doc = notification._id ? notification : await Notification.findById(notification)
  if (!doc) return null
  if (doc.status === 'sent') return doc
  if (!emailNotificationsEnabled()) {
    doc.lastError = 'Email notifications are disabled'
    await doc.save()
    return doc
  }
  const transporter = getTransporter()
  try {
    await transporter.sendMail({
      from: `${process.env.EMAIL_FROM_NAME || 'ShopGenius AI'} <${process.env.EMAIL_FROM}>`,
      to: doc.to,
      subject: doc.subject,
      html: renderTemplate(doc.template, doc.payload || {})
    })
    doc.status = 'sent'
    doc.sentAt = new Date()
    doc.attempts = (doc.attempts || 0) + 1
    doc.lastError = undefined
    await doc.save()
    return doc
  } catch (error) {
    doc.status = 'failed'
    doc.attempts = (doc.attempts || 0) + 1
    doc.lastError = String(error.message || 'Email delivery failed').slice(0, 500)
    await doc.save()
    return doc
  }
}

export async function retryNotification(id) {
  const doc = await Notification.findById(id)
  if (!doc) return null
  if (doc.status === 'sent') return doc
  doc.status = 'pending'
  await doc.save()
  return attemptDelivery(doc)
}

export async function getNotificationStats() {
  const [total, sent, pending, failed] = await Promise.all([
    Notification.countDocuments(),
    Notification.countDocuments({ status: 'sent' }),
    Notification.countDocuments({ status: 'pending' }),
    Notification.countDocuments({ status: 'failed' })
  ])
  return { total, sent, pending, failed }
}