import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Check, ChevronDown, Search, ShoppingBag, SlidersHorizontal, Sparkles, X } from 'lucide-react'
import products from './data/products'
import { api } from './services/api'
import { useAuth } from './context/useAuth'
import Navbar from './components/Navbar'
import AuthModal from './components/AuthModal'
import AccountPanel from './pages/AccountPanel'
import Checkout from './pages/Checkout'
import AdminWorkspace from './pages/AdminWorkspace'
import LoadingState from './components/LoadingState'
import ProductCard from './components/ProductCard'
import Sidebar from './components/Sidebar'
import AIChatbot from './components/AIChatbot'
import './App.css'

const money = (amount) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 }).format(amount)

function App() {
  const { user, cart, addProduct, updateQuantity, removeProduct, reloadServerCart, authReady } = useAuth()
<<<<<<< HEAD
const adminRoute = typeof window !== 'undefined' && window.location.pathname.startsWith('/admin')
=======
>>>>>>> fa36675 (update)
  const [catalogue, setCatalogue] = useState(products)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All products')
  const [sort, setSort] = useState('Featured')
  const [maxPrice, setMaxPrice] = useState(10000)
  const [availableOnly, setAvailableOnly] = useState(true)
  const [wishlistOnly, setWishlistOnly] = useState(false)
  const [wishlist, setWishlist] = useState(() => { try { return JSON.parse(localStorage.getItem('shopgenius-wishlist') || '[]') } catch { return [] } })
  const [showCart, setShowCart] = useState(false)
  const [showCheckout, setShowCheckout] = useState(false)
  const [authMode, setAuthMode] = useState('')
  const [showAccount, setShowAccount] = useState(false)
  const [admin, setAdmin] = useState(false)
  const [mobileFilters, setMobileFilters] = useState(false)
  const [activeProduct, setActiveProduct] = useState(null)
  const [toast, setToast] = useState('')
  useEffect(() => {
    const handler = (event) => {
      if (event.detail?.user?.role === 'admin') setAdmin(true)
      else setToast('This account does not have administrator access.')
    }
    window.addEventListener('shopgenius-authenticated', handler)
    return () => window.removeEventListener('shopgenius-authenticated', handler)
  }, [])
  useEffect(() => { localStorage.setItem('shopgenius-wishlist', JSON.stringify(wishlist)) }, [wishlist])
  useEffect(() => {
    api('/products?limit=100').then(({ items }) => {
      if (items?.length) setCatalogue(items.map((item) => ({
        ...item,
        id: item._id,
        category: item.categoryName,
        price: item.pricePaise / 100,
        originalPrice: (item.compareAtPaise || item.pricePaise) / 100,
        reviews: item.reviewCount,
        stock: item.stock,
      })))
    }).catch(() => {})
  }, [])
  const visible = useMemo(() => {
    let list = catalogue.filter((p) => (category === 'All products' || p.category === category) && p.price <= maxPrice && (!availableOnly || p.stock > 0) && (!wishlistOnly || wishlist.includes(p.id)) && `${p.name} ${p.category}`.toLowerCase().includes(query.toLowerCase()))
    if (sort === 'Price: low to high') list = [...list].sort((a,b) => a.price-b.price)
    if (sort === 'Price: high to low') list = [...list].sort((a,b) => b.price-a.price)
    if (sort === 'Top rated') list = [...list].sort((a,b) => b.rating-a.rating)
    return list
  }, [availableOnly, catalogue, category, maxPrice, query, sort, wishlist, wishlistOnly])
  const add = async (product) => { try { await addProduct(product); setToast(`${product.name} added to bag`) } catch (error) { setToast(error.message) } setTimeout(() => setToast(''), 2600) }
  const changeQuantity = async (item, quantity) => { try { await updateQuantity(item, quantity) } catch (error) { setToast(error.message); setTimeout(() => setToast(''), 2600) } }
  const removeFromCart = async (item) => { try { await removeProduct(item) } catch (error) { setToast(error.message); setTimeout(() => setToast(''), 2600) } }
  if (!authReady) return <LoadingState message="Please wait, loading your account..." />
<<<<<<< HEAD
  if (adminRoute) {
    if (!user) return <div className="auth-page"><AuthModal initialMode="login" onClose={() => {}} /></div>
    if (user.role !== 'admin') return <div className="admin-gate"><p>Administrator sign-in is required.</p><button className="checkout-btn" onClick={() => { window.location.href = '/' }}>Return to storefront</button></div>
    return <AdminWorkspace onBack={() => { window.location.href = '/' }} />
  }
=======
>>>>>>> fa36675 (update)
  if (!user) return <div className="auth-page"><AuthModal initialMode="login" onClose={() => {}} /></div>
  if (admin) return user?.role === 'admin' ? <AdminWorkspace onBack={() => setAdmin(false)} /> : <div className="admin-gate"><p>Administrator sign-in is required.</p><button className="checkout-btn" onClick={()=>setAdmin(false)}>Return to storefront</button></div>
  return <div className="app-shell">
    <div className="announcement">A little something for your next find — <b>free delivery over ₹1,999</b><span>✦</span></div>
    <Navbar query={query} setQuery={setQuery} cartCount={cart.reduce((sum, item) => sum + item.qty, 0)} onCart={() => setShowCart(true)} onAdmin={() => user?.role === 'admin' ? setAdmin(true) : user ? setToast('This account does not have administrator access.') : setAuthMode('login')} onAccount={() => user ? setShowAccount(true) : setAuthMode('login')} user={user} wishlistActive={wishlistOnly} onWishlist={() => {setWishlistOnly((old) => !old); document.getElementById('catalogue')?.scrollIntoView({behavior:'smooth'})}} />
    <main>
      <section className="hero-banner"><div className="hero-copy"><span className="hero-kicker"><Sparkles size={13}/> THE EVERYDAY EDIT</span><h1>Good things.<br/><em>Great finds.</em></h1><p>Thoughtful picks for the way you live, work and play.</p><button className="hero-cta" onClick={() => document.getElementById('catalogue')?.scrollIntoView({behavior:'smooth'})}>Explore the collection <ArrowRight size={16}/></button><div className="hero-note">CURATED FOR YOU <span>·</span> NEW SEASON, NEW ENERGY</div></div><div className="hero-art" aria-label="Abstract product showcase"><div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><div className="art-sun"/><div className="art-product art-bag"><span>G</span></div><div className="art-product art-sphere"/><div className="art-product art-box"/><div className="art-caption">THE THOUGHTFUL<br/>THINGS EDIT</div><div className="art-sticker">MADE FOR<br/>YOUR EVERYDAY</div></div><div className="hero-index">01 <span>/ 03</span></div></section>
      <div className="trust-row"><span><i>✳</i> Curated with care</span><span><i>↗</i> Free delivery over ₹1,999</span><span><i>♡</i> Easy 7-day returns</span><span className="trust-rating">★★★★★ <b>4.8/5 happy shoppers</b></span></div>
      <section className="collection-intro" id="catalogue"><div><p className="eyebrow">YOUR NEXT FAVOURITE IS HERE</p><h2>Find your <em>good thing.</em></h2></div><p>Useful, lovely, and made to be used. Browse all the little things that make a day better.</p></section>
      <div className="catalogue-layout"><aside className={`filters ${mobileFilters ? 'filters-open' : ''}`}><div className="filter-head"><b>Filters</b><button onClick={() => {setCategory('All products'); setMaxPrice(10000); setQuery(''); setAvailableOnly(true); setWishlistOnly(false)}}>Clear all</button><button className="filter-close" onClick={() => setMobileFilters(false)}><X size={17}/></button></div><Sidebar category={category} setCategory={setCategory} maxPrice={maxPrice} setMaxPrice={setMaxPrice} availableOnly={availableOnly} setAvailableOnly={setAvailableOnly} products={catalogue}/></aside><section className="catalogue"><div className="catalogue-toolbar"><div><button className="mobile-filter-btn" onClick={() => setMobileFilters(true)}><SlidersHorizontal size={15}/> Filters</button><span className="result-count">{wishlistOnly?'Wishlist · ':''}Showing <b>{visible.length}</b> products</span></div><label>Sort by <select value={sort} onChange={(e) => setSort(e.target.value)}><option>Featured</option><option>Top rated</option><option>Price: low to high</option><option>Price: high to low</option></select><ChevronDown size={14}/></label></div>{visible.length ? <div className="product-grid">{visible.map((product, i) => <ProductCard key={product.id} product={product} index={i} wished={wishlist.includes(product.id)} onWishlist={() => setWishlist((old) => old.includes(product.id) ? old.filter((id) => id !== product.id) : [...old, product.id])} onAdd={() => add(product)} onOpen={() => setActiveProduct(product)}/>)}</div> : <div className="empty-results"><Search size={24}/><h3>No finds just yet</h3><p>Try another search or clear some filters.</p><button onClick={() => {setQuery(''); setCategory('All products'); setMaxPrice(10000); setAvailableOnly(true); setWishlistOnly(false)}}>Clear filters</button></div>}<div className="catalogue-bottom">You’re all caught up <span>✦</span></div></section></div>
      <section className="concierge-promo"><div className="promo-icon"><Sparkles size={22}/></div><div><p className="eyebrow">A LITTLE HELP, A LOT OF GOOD IDEAS</p><h2>Meet your shopping <em>sidekick.</em></h2><p>Tell us what you’re looking for. We’ll help you find the right thing.</p></div><button onClick={() => window.dispatchEvent(new Event('open-shopgenius-chat'))}>Ask the concierge <ArrowRight size={16}/></button><div className="promo-orb"/></section>
    </main>
    <footer className="footer"><div className="footer-brand"><span className="brand-mark"><Sparkles size={17}/></span> ShopGenius<span>AI</span><p>Thoughtful finds for everyday life.</p></div><div><b>EXPLORE</b><a href="#catalogue">Shop all</a><a href="#catalogue">New arrivals</a><a href="#catalogue">Our story</a></div><div><b>NEED A HAND?</b><a href="#">Shipping & returns</a><a href="#">Contact us</a><a href="#">FAQs</a></div><div className="newsletter"><b>GOOD THINGS, IN YOUR INBOX</b><p>New finds, little joys, no noise.</p><form onSubmit={async(e) => {e.preventDefault(); const field=e.currentTarget.elements.email; try {const result=await api('/newsletter',{method:'POST',body:JSON.stringify({email:field.value})});setToast(result.message);field.value=''} catch(error){setToast(error.message)} setTimeout(() => setToast(''), 3000)}}><input name="email" type="email" placeholder="Your email address" required/><button aria-label="Subscribe"><ArrowRight size={16}/></button></form></div><div className="footer-legal">© 2026 ShopGenius AI · Demo storefront · All prices in INR <span>Made for the everyday <i>✳</i></span></div></footer>
    <AIChatbot onAddToCart={add}/>
    {showCart && <div className="overlay" onClick={() => setShowCart(false)}><aside className="cart-drawer" onClick={(e) => e.stopPropagation()}><div className="drawer-head"><div><span className="eyebrow">YOUR GOOD FINDS</span><h2>Your bag <small>({cart.reduce((sum,item) => sum+item.qty,0)})</small></h2></div><button onClick={() => setShowCart(false)}><X size={20}/></button></div>{cart.length ? <><div className="cart-items">{cart.map((item,i) => <div className="cart-item" key={item.lineId||item.id}><div className={`cart-thumb product-visual visual-${i % 6}`}>{item.images?.[0]?<img className="product-photo" src={item.images[0]} alt=""/>:<span>{['◉','◒','⌚','▱','◉','◌'][i%6]}</span>}</div><div className="cart-info"><b>{item.name}</b><small>{item.category}</small><div className="cart-qty"><button onClick={() => changeQuantity(item,Math.max(1,item.qty-1))}>−</button><span>{item.qty}</span><button onClick={() => changeQuantity(item,item.qty+1)}>+</button></div></div><strong>{money(item.price * item.qty)}</strong><button className="remove-item" onClick={() => removeFromCart(item)}>Remove</button></div>)}</div><div className="cart-summary"><p><span>Subtotal</span><b>{money(cart.reduce((sum,item) => sum+item.price*item.qty,0))}</b></p><small>Shipping is calculated at checkout. Free delivery over ₹1,999.</small><button className="checkout-btn" onClick={() => {setShowCart(false); if(user) setShowCheckout(true); else {setShowCheckout(true); setAuthMode('login')}}}>Continue to checkout <ArrowRight size={16}/></button></div></> : <div className="cart-empty"><ShoppingBag size={30}/><h3>Your bag is taking a little break</h3><p>Let’s find something lovely to bring home.</p><button onClick={() => setShowCart(false)}>Browse the collection</button></div>}</aside></div>}
    {activeProduct && <div className="overlay" onClick={() => setActiveProduct(null)}><section className="product-modal" onClick={(e) => e.stopPropagation()}><button className="modal-close" onClick={() => setActiveProduct(null)}><X size={19}/></button><div className={`modal-visual product-visual visual-${Math.max(0,catalogue.indexOf(activeProduct))%6}`}>{activeProduct.images?.[0]?<img className="product-photo" src={activeProduct.images[0]} alt={activeProduct.name}/>:<span>{['◉','◒','⌚','▱','◉','◌'][Math.max(0,catalogue.indexOf(activeProduct))%6]}</span>}</div><div className="modal-info"><p className="eyebrow">{activeProduct.category.toUpperCase()} · A GOOD FIND</p><h2>{activeProduct.name}</h2><div className="rating-line">★★★★★ <span>{activeProduct.rating} ({activeProduct.reviews} reviews)</span></div><div className="modal-price">{money(activeProduct.price)} {activeProduct.originalPrice>activeProduct.price&&<del>{money(activeProduct.originalPrice)}</del>}</div><p className="modal-desc">{activeProduct.description||'A thoughtful everyday essential, picked for its lovely design and the little details that make all the difference.'}</p><div className={`availability ${activeProduct.stock===0?'unavailable':''}`}><Check size={15}/>{activeProduct.stock===0?'Currently out of stock':`${activeProduct.stock} in stock and ready to find a new home`}</div><button className="checkout-btn" disabled={activeProduct.stock===0} onClick={() => {add(activeProduct); setActiveProduct(null)}}>{activeProduct.stock===0?'Sold out':<>Add to bag <ShoppingBag size={16}/></>}</button><p className="modal-note">Free delivery on orders over ₹1,999 · Easy 7-day returns</p></div></section></div>}
    {showCheckout && user && <Checkout cart={cart} user={user} onClose={() => {setShowCheckout(false); reloadServerCart().catch(()=>{})}} onComplete={() => reloadServerCart().catch(()=>{})}/>}
    {authMode && <AuthModal initialMode={authMode} onClose={() => setAuthMode('')}/>}
    {showAccount && user && <AccountPanel onClose={() => setShowAccount(false)}/>}
    {toast && <div className="toast"><Check size={16}/>{toast}</div>}
  </div>
}

export default App
