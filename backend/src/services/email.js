import nodemailer from 'nodemailer'
import { Notification } from '../models/index.js'

export const MAX_ATTEMPTS = 6
export const RETRY_DELAYS = [60_000, 5 * 60_000, 15 * 60_000, 60 * 60_000, 6 * 60 * 60_000]
const LOCK_DURATION = 5 * 60_000

function money(paise) {
  return `₹${(Number(paise || 0) / 100).toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  })}`
}

export function emailNotificationsEnabled() {
  return process.env.EMAIL_NOTIFICATIONS_ENABLED === 'true' &&
    Boolean(process.env.SMTP_HOST) &&
    Boolean(process.env.SMTP_USER) &&
    Boolean(process.env.SMTP_PASS) &&
    Boolean(process.env.EMAIL_FROM)
}

function getTransporter() {
  if (!emailNotificationsEnabled()) return null

  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    connectionTimeout: 15_000,
    greetingTimeout: 15_000,
    socketTimeout: 20_000,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    }
  })
}

function wrap(title, body) {
  return `<!doctype html><html><body style="margin:0;padding:0;background:#f5f6f8;font-family:DM Sans,Arial,sans-serif;color:#24272c"><div style="max-width:640px;margin:0 auto;padding:24px"><div style="background:#173d37;color:#fff;padding:18px 24px;border-radius:12px 12px 0 0"><strong>ShopGenius AI</strong></div><div style="background:#fff;padding:24px;border:1px solid #e8e9ea;border-top:0;border-radius:0 0 12px 12px"><h1 style="font-size:22px;margin:0 0 12px;color:#263631">${title}</h1>${body}<p style="font-size:12px;color:#9a9ea4;margin-top:24px">Need help? Contact ShopGenius support. All prices are in INR (₹).</p></div></div></body></html>`
}

export function renderTemplate(template, payload = {}) {
  const order = payload.order || {}
  const items = (order.items || [])
    .map((item) => `<li>${item.name || 'Product'} × ${item.quantity} — ${money(item.pricePaise)}</li>`)
    .join('')

  const orderNumber = `#${String(order._id || '').slice(-8).toUpperCase()}`

  switch (template) {
    case 'order_confirmation':
      return wrap('Order confirmed', `<p>Your order <b>${orderNumber}</b> has been confirmed.</p><ul>${items}</ul><p><b>Total:</b> ${money(order.totalPaise)}</p><p>Estimated delivery: ${order.estimatedDeliveryDate ? new Date(order.estimatedDeliveryDate).toLocaleDateString('en-IN') : 'to be updated'} (estimate).</p>`)

    case 'payment_confirmation':
      return wrap('Payment confirmed', `<p>Payment for order <b>${orderNumber}</b> was successful.</p><p><b>Amount:</b> ${money(order.totalPaise)}</p>`)

    case 'order_processing':
      return wrap('Your order is being processed', `<p>Order <b>${orderNumber}</b> is now being prepared.</p><ul>${items}</ul>`)

    case 'order_shipped':
      return wrap('Your order has shipped', `<p>Order <b>${orderNumber}</b> has been shipped.</p><ul>${items}</ul>`)

    case 'out_for_delivery':
      return wrap('Out for delivery', `<p>Order <b>${orderNumber}</b> is out for delivery.</p>`)

    case 'order_delivered':
      return wrap('Order delivered', `<p>Order <b>${orderNumber}</b> has been delivered.</p>`)

    case 'order_cancelled':
      return wrap('Order cancelled', `<p>Order <b>${orderNumber}</b> has been cancelled.</p>${payload.reason ? `<p>Reason: ${payload.reason}</p>` : ''}`)

    case 'return_approved':
      return wrap('Return approved', `<p>Your return request for order <b>${orderNumber}</b> has been approved.</p>`)

    case 'return_rejected':
      return wrap('Return rejected', `<p>Your return request for order <b>${orderNumber}</b> was rejected.</p>${payload.reason ? `<p>Reason: ${payload.reason}</p>` : ''}`)

    case 'refund_confirmed':
      return wrap('Refund confirmed', `<p>A refund of <b>${money(payload.amountPaise || order.totalPaise)}</b> has been processed for order <b>${orderNumber}</b>.</p>${payload.reference ? `<p>Reference: ${payload.reference}</p>` : ''}`)

    case 'replacement_dispatched':
      return wrap('Replacement dispatched', `<p>A replacement for order <b>${orderNumber}</b> has been dispatched.</p>`)

    case 'replacement_completed':
      return wrap('Replacement completed', `<p>The replacement process for order <b>${orderNumber}</b> is complete.</p>`)

    default:
      return wrap('ShopGenius AI notification', `<p>${payload.message || 'You have a new update.'}</p>`)
  }
}

export function retryDelayMs(attempts) {
  return RETRY_DELAYS[attempts - 1] ?? null
}

function retryDate(attempts) {
  const delay = retryDelayMs(attempts)
  return delay ? new Date(Date.now() + delay) : null
}

function dueCondition(now) {
  return {
    status: { $in: ['pending', 'failed'] },
    $or: [
      { attempts: { $exists: false } },
      { attempts: null },
      { attempts: { $lt: MAX_ATTEMPTS } }
    ],
    $and: [
      {
        $or: [
          { nextAttemptAt: { $lte: now } },
          { nextAttemptAt: { $exists: false } },
          { nextAttemptAt: null }
        ]
      },
      {
        $or: [
          { lockUntil: { $exists: false } },
          { lockUntil: { $lte: now } },
          { lockUntil: null }
        ]
      }
    ]
  }
}

export async function queueEmail({ userId, to, subject, template, eventKey, payload = {} }) {
  try {
    const existing = await Notification.findOne({ eventKey })
    if (existing) return existing

    const notification = await Notification.create({
      user: userId,
      to,
      subject,
      template,
      eventKey,
      payload,
      status: 'pending',
      nextAttemptAt: new Date(Date.now() + 60_000),
      lockUntil: new Date(Date.now() + LOCK_DURATION)
    })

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
  const doc = notification?._id
    ? notification
    : await Notification.findById(notification)

  if (!doc || doc.status === 'sent') return doc

  if (!emailNotificationsEnabled()) {
    doc.lastError = 'Email notifications are disabled'
    doc.nextAttemptAt = new Date(Date.now() + 15 * 60_000)
    doc.lockUntil = undefined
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
    doc.nextAttemptAt = undefined
    doc.lockUntil = undefined
    await doc.save()
    return doc
  } catch (error) {
    doc.attempts = (doc.attempts || 0) + 1
    doc.status = 'failed'
    doc.lastError = String(error.message || 'Email delivery failed').slice(0, 500)
    doc.nextAttemptAt = retryDate(doc.attempts)
    doc.lockUntil = undefined
    await doc.save()
    return doc
  }
}

export async function processDueNotifications() {
  if (!emailNotificationsEnabled()) {
    return { processed: 0, skipped: true }
  }

  const now = new Date()

  const due = await Notification.find(dueCondition(now))
    .select('_id')
    .limit(20)
    .lean()

  let processed = 0

  for (const item of due) {
    // Atomic claim: only one cron instance can own a notification at a time.
    const claimed = await Notification.findOneAndUpdate(
      { _id: item._id, ...dueCondition(now) },
      { $set: { lockUntil: new Date(Date.now() + LOCK_DURATION) } },
      { new: true }
    )

    if (!claimed) continue

    await attemptDelivery(claimed)
    processed += 1
  }

  return { processed, skipped: false }
}

export async function retryNotification(id) {
  const now = new Date()

  // Claim atomically so a manual retry cannot overlap with the cron worker.
  const claimed = await Notification.findOneAndUpdate(
    {
      _id: id,
      status: { $ne: 'sent' },
      $or: [
        { lockUntil: { $exists: false } },
        { lockUntil: { $lte: now } },
        { lockUntil: null }
      ]
    },
    {
      $set: {
        status: 'pending',
        nextAttemptAt: now,
        lockUntil: new Date(Date.now() + LOCK_DURATION)
      }
    },
    { new: true }
  )

  if (!claimed) return Notification.findById(id)

  return attemptDelivery(claimed)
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
