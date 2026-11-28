import { useEffect, useState } from 'react'
import { ArrowRight, LogOut, MapPin, PackageCheck, UserRound, X } from 'lucide-react'
import { api, jsonBody, money } from '../services/api'
import { useAuth } from '../context/useAuth'

export default function AccountPanel({ onClose }) {
  const { user, logout, setUser } = useAuth()
  const [tab, setTab] = useState('orders')
  const [orders, setOrders] = useState([])
  const [addresses, setAddresses] = useState([])
  const [name, setName] = useState(user.name)
  const [returns, setReturns] = useState([])
  const [returning, setReturning] = useState(null)
  const [returnType, setReturnType] = useState('return')
  const [returnReason, setReturnReason] = useState('')
  const [returnDescription, setReturnDescription] = useState('')
  const [returnImages, setReturnImages] = useState([])
  const [returnBusy, setReturnBusy] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  useEffect(() => {
    api('/orders').then((data) => setOrders(data.orders || [])).catch((e) => setError(e.message))
    api('/addresses').then((data) => setAddresses(data.addresses || [])).catch(() => {})
    api('/returns').then((data) => setReturns(data.requests || [])).catch(() => {})
  }, [])
  async function uploadReturnImage(file) {
    if (!file) return
    setReturnBusy(true)
    setError('')
    try {
      const body = new FormData()
      body.append('image', file)
      const data = await api('/uploads', { method: 'POST', body })
      setReturnImages((old) => [...old, data.url])
    } catch (err) {
      setError(err.message)
    } finally {
      setReturnBusy(false)
    }
  }
  async function submitReturn(orderId) {
    setReturnBusy(true)
    setError('')
    setMessage('')
    try {
      await api(`/orders/${orderId}/return`, { method: 'POST', body: jsonBody({ type: returnType, reason: returnReason, description: returnDescription, images: returnImages }) })
      const data = await api('/returns')
      setReturns(data.requests || [])
      setMessage('Return request submitted successfully.')
      setReturning(null)
      setReturnReason('')
      setReturnDescription('')
      setReturnImages([])
    } catch (err) {
      setError(err.message)
    } finally {
      setReturnBusy(false)
    }
  }
  async function updateProfile(e) { e.preventDefault(); setBusy(true); setError(''); setMessage(''); try { const data = await api('/auth/me', { method: 'PUT', body: jsonBody({ name }) }); setUser(data.user); setMessage('Your profile has been updated.') } catch (err) { setError(err.message) } finally { setBusy(false) } }
  async function cancelOrder(orderId) { setError(''); try { const { order } = await api(`/orders/${orderId}/cancel`, { method: 'POST', body: '{}' }); setOrders((all) => all.map((item) => item._id === order._id ? order : item)) } catch (err) { setError(err.message) } }
  async function removeAddress(addressId) { setError(''); try { await api(`/addresses/${addressId}`, { method: 'DELETE' }); setAddresses((all) => all.filter((item) => item._id !== addressId)) } catch (err) { setError(err.message) } }
  async function signOut() { setBusy(true); try { await logout(); onClose() } catch (err) { setError(err.message) } finally { setBusy(false) } }
  return <div className="overlay account-overlay" onMouseDown={(e)=>e.target===e.currentTarget&&onClose()}><section className="account-panel"><header className="account-header"><div><span className="account-avatar"><UserRound size={19}/></span><span><b>{user.name}</b><small>{user.email}</small></span></div><button onClick={onClose} aria-label="Close account"><X size={19}/></button></header><nav className="account-tabs"><button className={tab==='orders'?'active':''} onClick={()=>setTab('orders')}><PackageCheck size={15}/> Orders</button><button className={tab==='profile'?'active':''} onClick={()=>setTab('profile')}><UserRound size={15}/> Profile</button><button className={tab==='addresses'?'active':''} onClick={()=>setTab('addresses')}><MapPin size={15}/> Addresses</button></nav><div className="account-body">{error&&<p role="alert" className="form-error">{error}</p>}{message&&<p className="account-success">{message}</p>}{tab==='orders'&&<><p className="eyebrow">YOUR SHOPPING STORY</p><h2>Your orders</h2>{orders.length?orders.map((order)=> <article className="order-card" key={order._id}><div className="order-card-head"><span><b>Order {order._id.slice(-8).toUpperCase()}</b><small>{new Date(order.createdAt).toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'})}</small></span><span className={`order-status status-${order.status}`}>{order.status}</span></div><div className="order-card-items">{order.items.map((item)=><span key={item._id||item.product}>{item.name} × {item.quantity}</span>)}</div><div className="order-tracking-timeline">{(order.statusHistory||[{status:order.status,at:order.createdAt}]).map((entry,index)=><span key={index} className={`timeline-step ${index=== (order.statusHistory||[]).length-1?'current':''}`}>{entry.status.replace(/_/g,' ')} · {new Date(entry.at).toLocaleDateString('en-IN',{day:'numeric',month:'short'})}</span>)}</div>{order.estimatedDeliveryDate&&<p className="delivery-estimate">Estimated delivery: {new Date(order.estimatedDeliveryDate).toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'})} (estimate)</p>}{order.status==='delivered'&&(order.deliveredAt||order.updatedAt||order.createdAt)&&<p className="delivery-estimate">Return by: {new Date(new Date(order.deliveredAt||order.updatedAt||order.createdAt).getTime()+7*86400000).toLocaleDateString('en-IN',{day:'numeric',month:'long',year:'numeric'})}</p>}{(() => {const request=returns.find((item)=>String(item.order?._id||item.order)===String(order._id));if(request)return <p className="delivery-estimate">Return status: {request.status.replace(/_/g,' ')} {request.refundStatus&&request.refundStatus!=='not_applicable'?`· Refund: ${request.refundStatus}`:''}</p>;const deliveredAt=order.deliveredAt||order.updatedAt||order.createdAt;if(order.status==='delivered'&&deliveredAt&&Date.now()-new Date(deliveredAt).getTime()<=7*86400000)return <button className="checkout-btn" style={{marginTop:'10px',height:'36px'}} onClick={()=>setReturning(order._id)}>Request return or replacement</button>;return null})()}{returning===order._id&&<div className="checkout-section" style={{marginTop:'12px'}}><label>Request type<select value={returnType} onChange={(e)=>setReturnType(e.target.value)}><option value="return">Return & refund</option><option value="replacement">Replacement</option></select></label><label>Reason<input value={returnReason} onChange={(e)=>setReturnReason(e.target.value)} placeholder="Why are you returning this?"/></label><label>Description<textarea rows="3" value={returnDescription} onChange={(e)=>setReturnDescription(e.target.value)} placeholder="Optional details"/></label><label>Supporting images<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={(e)=>uploadReturnImage(e.target.files?.[0])}/></label>{returnImages.length>0&&<p className="account-success">{returnImages.length} image(s) uploaded</p>}<div className="admin-form-two"><button className="admin-primary" disabled={returnBusy||returnReason.trim().length<3} onClick={()=>submitReturn(order._id)}>{returnBusy?'Submitting…':'Submit request'}</button><button onClick={()=>{setReturning(null);setReturnReason('');setReturnDescription('');setReturnImages([])}}>Cancel</button></div></div>}<div className="order-card-footer"><b>{money(order.totalPaise/100)}</b><span>{order.paymentStatus==='paid'?'Paid':order.paymentStatus==='cod_due'?'Cash on delivery':'Payment pending'}</span>{['pending','confirmed'].includes(order.status)&&['pending','cod_due','failed'].includes(order.paymentStatus)&&<button onClick={()=>cancelOrder(order._id)}>Cancel order</button>}</div></article>):<div className="account-empty"><PackageCheck size={28}/><b>No orders yet</b><p>Your next good find is waiting.</p></div>}</>}{tab==='profile'&&<><p className="eyebrow">YOUR DETAILS</p><h2>Profile</h2><form className="account-form" onSubmit={updateProfile}><label>Full name<input value={name} onChange={(e)=>setName(e.target.value)} minLength="2" maxLength="80" required/></label><label>Email address<input value={user.email} disabled/></label><button className="checkout-btn" disabled={busy}>{busy?'Saving…':'Save changes'} <ArrowRight size={15}/></button></form></>}{tab==='addresses'&&<><p className="eyebrow">READY WHEN YOU ARE</p><h2>Saved addresses</h2>{addresses.length?addresses.map((address)=><article className="saved-account-address" key={address._id}><MapPin size={17}/><div><b>{address.label||'Delivery address'}</b><p>{address.line1}{address.line2&&`, ${address.line2}`}<br/>{address.city}, {address.state} {address.pincode}<br/>{address.phone}</p></div><button onClick={()=>removeAddress(address._id)}>Remove</button></article>):<div className="account-empty"><MapPin size={28}/><b>No saved addresses</b><p>You can save an address at checkout.</p></div>}</>}</div><footer className="account-footer"><button onClick={signOut} disabled={busy}><LogOut size={15}/> Sign out</button><small>Good things, made simple.</small></footer></section></div>
}
