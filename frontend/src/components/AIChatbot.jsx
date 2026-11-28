import { useEffect, useRef, useState } from 'react'
import { ArrowUp, Bot, Check, ChevronDown, MessageCircle, Sparkles, X } from 'lucide-react'
import { money } from '../services/api'

const starters = ['Find me something under ₹2,000', 'Help me pick a gift', 'What’s trending right now?']
export default function AIChatbot({ onAddToCart }) {
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [busy, setBusy] = useState(false)
  const [messages, setMessages] = useState([])
  const [notice, setNotice] = useState('')
  const endRef = useRef(null)
  useEffect(() => { const handler=()=>setOpen(true); window.addEventListener('open-shopgenius-chat',handler); return()=>window.removeEventListener('open-shopgenius-chat',handler) }, [])
  useEffect(() => { endRef.current?.scrollIntoView({behavior:'smooth'}) }, [messages, busy])
  async function send(text = input) {
    const message = text.trim(); if (!message || busy) return
    setInput(''); setNotice(''); setMessages((old) => [...old,{role:'user',text:message}]); setBusy(true)
    try {
      const response = await fetch(`${import.meta.env.VITE_API_URL || 'http://localhost:5000/api'}/ai/chat`, {method:'POST', credentials:'include', headers:{'Content-Type':'application/json'}, body:JSON.stringify({message})})
      const data = await response.json()
      if (!response.ok) throw new Error(data.message || 'The concierge is taking a short break.')
      setMessages((old)=>[...old,{role:'assistant',text:data.reply || data.message || 'Here are a few ideas for you.',products:data.products || []}])
    } catch (error) {
      setMessages((old)=>[...old,{role:'assistant',text:'I can help you discover a good find, but the AI concierge is not connected yet. You can still browse our curated picks below.',products:[]}]); setNotice(error.message.includes('fetch') ? 'Connect the backend and add a Gemini API key to enable AI recommendations.' : error.message)
    } finally { setBusy(false) }
  }
  return <><button className={`chat-fab ${open?'chat-fab-open':''}`} onClick={()=>setOpen(!open)} aria-label={open?'Close shopping concierge':'Open shopping concierge'}>{open?<X size={19}/>:<><span className="chat-spark"><Sparkles size={15}/></span><span>Need a little help?</span><MessageCircle size={18}/></>}</button>{open&&<section className="chat-window" aria-label="Shopping concierge"><header className="chat-header"><div className="chat-avatar"><Sparkles size={18}/></div><div><b>Your shopping sidekick</b><small><i/> Here to help you find a good thing</small></div><button onClick={()=>setOpen(false)} aria-label="Close"><ChevronDown size={19}/></button></header><div className="chat-thread">{!messages.length&&<div className="chat-welcome"><span className="welcome-spark"><Sparkles size={19}/></span><h3>Hi there, good to see you.</h3><p>Tell me what you have in mind and I’ll help you find just the right thing.</p><div className="suggestion-label">A FEW IDEAS TO GET US STARTED</div><div className="suggestions">{starters.map((s)=><button key={s} onClick={()=>send(s)}>{s}<span>↗</span></button>)}</div></div>}{messages.map((m,i)=><div className={`chat-message ${m.role}`} key={i}>{m.role==='assistant'&&<span className="message-avatar"><Bot size={13}/></span>}<div className="message-content"><p>{m.text}</p>{m.products?.length>0&&<div className="chat-products">{m.products.map((p,j)=><div className="chat-product" key={p._id || p.id || j}><div className={`chat-product-thumb product-visual visual-${j%6}`}>{p.images?.[0]?<img className="product-photo" src={p.images[0]} alt=""/>:<span>✳</span>}</div><div><b>{p.name}</b><small>{money(Number(p.price))}</small></div><button aria-label={`Add ${p.name} to bag`} onClick={()=>onAddToCart({...p,id:p.id || p._id})}><Check size={15}/></button></div>)}</div>}</div></div>)}{busy&&<div className="typing"><span/><span/><span/> Finding a good match</div>}{notice&&<div className="chat-notice">{notice}</div>}<div ref={endRef}/></div><form className="chat-input" onSubmit={(e)=>{e.preventDefault();send()}}><input placeholder="Tell me what you’re looking for…" value={input} onChange={(e)=>setInput(e.target.value)}/><button aria-label="Send message" disabled={!input.trim()||busy}><ArrowUp size={17}/></button></form><div className="chat-footer-note"><Sparkles size={11}/> Powered by ShopGenius AI</div></section>}</>
}
