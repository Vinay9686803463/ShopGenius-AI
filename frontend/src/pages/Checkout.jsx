import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle2, MapPin, ShieldCheck, Tag, X } from 'lucide-react'
import { api, jsonBody, money } from '../services/api'

const blankAddress = { label: 'Home', line1: '', line2: '', city: '', state: '', pincode: '', phone: '' }

export default function Checkout({ cart, user, onClose, onComplete }) {
  const [addresses, setAddresses] = useState([])
  const [selectedId, setSelectedId] = useState('new')
  const [address, setAddress] = useState(blankAddress)
  const [saveAddress, setSaveAddress] = useState(true)
  const [paymentMethod, setPaymentMethod] = useState('razorpay')
  const [coupon, setCoupon] = useState('')
  const [discountPaise, setDiscountPaise] = useState(0)
  const [couponMessage, setCouponMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [completedOrder, setCompletedOrder] = useState(null)
  const subtotal = useMemo(() => cart.reduce((sum, item) => sum + item.price * item.qty, 0), [cart])
  const cartReady = cart.length > 0 && cart.every((item) => item.lineId)
  const shipping = subtotal * 100 - discountPaise >= 199900 ? 0 : 99
  const total = Math.max(0, subtotal - discountPaise / 100 + shipping)

  useEffect(() => { api('/addresses').then(({ addresses: saved }) => setAddresses(saved || [])).catch(() => {}) }, [])
  function updateAddress(event) { setAddress((old) => ({ ...old, [event.target.name]: event.target.value })) }
  async function applyCoupon() {
    setCouponMessage('')
    try { const data = await api('/coupons/validate', { method: 'POST', body: jsonBody({ code: coupon }) }); setDiscountPaise(data.discountPaise); setCouponMessage(`Coupon ${data.code} applied · ${money(data.discount)}`) }
    catch (e) { setDiscountPaise(0); setCouponMessage(e.message) }
  }
  function selectedAddress() { return selectedId !== 'new' ? addresses.find((saved) => saved._id === selectedId) : address }
  async function saveDeliveryAddress() {
    const delivery = selectedAddress()
    if (!delivery?.line1 || !delivery.city || !delivery.state || !/^\d{6}$/.test(String(delivery.pincode)) || !delivery.phone) throw new Error('Complete your delivery address, including a 6-digit PIN code and phone number.')
    if (selectedId === 'new' && saveAddress) {
      const { address: saved } = await api('/addresses', { method: 'POST', body: jsonBody({ ...delivery, isDefault: addresses.length === 0 }) })
      setAddresses((old) => [saved, ...old])
    }
    return delivery
  }
  async function loadRazorpay() {
    if (window.Razorpay) return
    await new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = 'https://checkout.razorpay.com/v1/checkout.js'
      script.onload = resolve
      script.onerror = () => reject(new Error('Could not load Razorpay checkout. Check your connection and try again.'))
      document.body.appendChild(script)
    })
  }
  async function placeOrder(event) {
    event.preventDefault(); setError(''); setBusy(true)
    let createdOrderId = null
    try {
      const delivery = await saveDeliveryAddress()
      const { order } = await api('/orders', { method: 'POST', body: jsonBody({ address: delivery, paymentMethod, couponCode: coupon.trim() }) })
      createdOrderId = order._id
      if (paymentMethod === 'cod') { setCompletedOrder(order); onComplete?.(order); return }
      const { keyId, order: gatewayOrder } = await api('/payments/create-order', { method: 'POST', body: jsonBody({ orderId: order._id }) })
      await loadRazorpay()
      const checkout = new window.Razorpay({
        key: keyId,
        amount: gatewayOrder.amount,
        currency: 'INR',
        name: 'ShopGenius AI',
        description: `Order ${order._id.slice(-8).toUpperCase()}`,
        order_id: gatewayOrder.id,
        prefill: { name: user.name, email: user.email, contact: delivery.phone },
        theme: { color: '#173f38' },
        handler: async (response) => {
          try {
            await api('/payments/verify', { method: 'POST', body: jsonBody(response) })
            const { order: verified } = await api(`/orders/${order._id}`)
            setCompletedOrder(verified); onComplete?.(verified); setBusy(false)
          } catch (verificationError) { setError(`Payment could not be verified: ${verificationError.message}`); setBusy(false) }
        },
        modal: { ondismiss: () => { api(`/orders/${order._id}/cancel`, { method: 'POST', body: '{}' }).catch(() => {}); setBusy(false) } },
      })
      checkout.on('payment.failed', (response) => { api(`/orders/${order._id}/cancel`, { method: 'POST', body: '{}' }).catch(() => {}); setError(response.error?.description || 'Payment failed. Your order has not been confirmed.'); setBusy(false) })
      checkout.open()
    } catch (e) { if(createdOrderId) api(`/orders/${createdOrderId}/cancel`, { method: 'POST', body: '{}' }).catch(() => {}); setError(e.message); setBusy(false) }
  }

  if (completedOrder) return <div className="overlay checkout-overlay"><section className="checkout-success"><button className="modal-close" onClick={onClose} aria-label="Close"><X size={19}/></button><CheckCircle2 size={46}/><p className="eyebrow">ORDER {completedOrder._id?.slice(-8).toUpperCase()}</p><h2>That’s a good find.</h2><p>Your order is {completedOrder.paymentMethod === 'cod' ? 'confirmed. Pay by cash on delivery.' : 'paid and confirmed.'}</p><strong>{money(completedOrder.totalPaise / 100)}</strong><button className="checkout-btn" onClick={onClose}>Back to shopping <ArrowRight size={16}/></button></section></div>

  return <div className="overlay checkout-overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}><section className="checkout-panel"><header className="checkout-header"><button onClick={onClose}><ArrowLeft size={16}/> Back to your bag</button><span className="checkout-brand">shopgenius<span>ai</span></span><button onClick={onClose} aria-label="Close checkout"><X size={18}/></button></header><form className="checkout-content" onSubmit={placeOrder}><main className="checkout-form-column"><p className="eyebrow">A FEW DETAILS, THEN IT’S YOURS</p><h2>Checkout</h2><section className="checkout-section"><h3><span>1</span> Delivery address</h3>{addresses.length>0&&<div className="saved-address-list"><label className={`saved-address ${selectedId!=='new'?'chosen':''}`}><input type="radio" name="savedAddress" checked={selectedId!=='new'} onChange={()=>setSelectedId(addresses[0]._id)}/><span><b>Saved address</b><small>{addresses[0].line1}, {addresses[0].city} · {addresses[0].pincode}</small></span><MapPin size={16}/></label>{addresses.length>1&&selectedId!=='new'&&<select aria-label="Choose saved address" value={selectedId} onChange={(e)=>setSelectedId(e.target.value)}>{addresses.map((saved)=><option key={saved._id} value={saved._id}>{saved.label}: {saved.line1}, {saved.city}</option>)}</select>}<label className={`saved-address ${selectedId==='new'?'chosen':''}`}><input type="radio" name="savedAddress" checked={selectedId==='new'} onChange={()=>setSelectedId('new')}/><span><b>Use a new address</b><small>Deliver somewhere else</small></span></label></div>}{selectedId==='new'&&<><div className="checkout-fields"><label>Address label<input name="label" value={address.label} onChange={updateAddress} placeholder="Home" maxLength="30"/></label><label className="wide-field">Address line 1<input name="line1" required value={address.line1} onChange={updateAddress} placeholder="Flat, house no., building, street" maxLength="160"/></label><label className="wide-field">Address line 2 <small>(optional)</small><input name="line2" value={address.line2} onChange={updateAddress} placeholder="Area, landmark" maxLength="160"/></label><label>City<input name="city" required value={address.city} onChange={updateAddress} maxLength="80"/></label><label>State<input name="state" required value={address.state} onChange={updateAddress} maxLength="80"/></label><label>PIN code<input name="pincode" required inputMode="numeric" pattern="[0-9]{6}" value={address.pincode} onChange={updateAddress} placeholder="6-digit PIN" maxLength="6"/></label><label>Phone number<input name="phone" required type="tel" pattern="\+?[0-9\s-]{10,15}" value={address.phone} onChange={updateAddress} placeholder="For delivery updates"/></label></div><label className="save-address-check"><input type="checkbox" checked={saveAddress} onChange={(e)=>setSaveAddress(e.target.checked)}/> Save this address to my account</label></>}</section><section className="checkout-section"><h3><span>2</span> Payment method</h3><div className="payment-options"><label className={paymentMethod==='razorpay'?'chosen':''}><input type="radio" name="payment" value="razorpay" checked={paymentMethod==='razorpay'} onChange={()=>setPaymentMethod('razorpay')}/><span><b>Pay online</b><small>UPI, cards, net banking · secured by Razorpay</small></span><ShieldCheck size={17}/></label><label className={paymentMethod==='cod'?'chosen':''}><input type="radio" name="payment" value="cod" checked={paymentMethod==='cod'} onChange={()=>setPaymentMethod('cod')}/><span><b>Cash on delivery</b><small>Pay when your good find arrives</small></span></label></div></section>{error&&<p role="alert" className="form-error">{error}</p>}</main><aside className="checkout-summary"><p className="eyebrow">YOUR GOOD FINDS</p><h3>Order summary <small>({cart.reduce((sum,item)=>sum+item.qty,0)})</small></h3><div className="checkout-items">{cart.map((item,index)=><div className="checkout-item" key={item.id}><div className={`checkout-thumb product-visual visual-${index%6}`}>{item.images?.[0]?<img className="product-photo" src={item.images[0]} alt=""/>:<span className="checkout-symbol">✦</span>}<i>{item.qty}</i></div><span><b>{item.name}</b><small>{item.category} · Qty {item.qty}</small></span><strong>{money(item.price*item.qty)}</strong></div>)}</div><div className="coupon-entry"><label><Tag size={15}/><input value={coupon} onChange={(e)=>{setCoupon(e.target.value.toUpperCase());setDiscountPaise(0);setCouponMessage('')}} placeholder="Coupon code" maxLength="30"/></label><button type="button" onClick={applyCoupon}>Apply</button></div>{couponMessage&&<p className={`coupon-message ${discountPaise?'success':''}`}>{couponMessage}</p>}{!cartReady&&<p className="checkout-cart-warning">Some items in your bag are not synced with your account. Remove them from the bag before placing this order.</p>}<div className="summary-lines"><p><span>Subtotal</span><b>{money(subtotal)}</b></p>{discountPaise>0&&<p><span>Discount</span><b className="discount-value">−{money(discountPaise/100)}</b></p>}<p><span>Shipping</span><b>{shipping?money(shipping):'Free'}</b></p><p className="summary-total"><span>Total</span><b>{money(total)}</b></p></div><button className="checkout-btn place-order" disabled={busy||!cartReady}>{busy?'Processing…':paymentMethod==='cod'?'Place order':'Continue to payment'} <ArrowRight size={16}/></button><small className="secure-note"><ShieldCheck size={13}/> Your payment details are encrypted and secure.</small></aside></form></section></div>
}
