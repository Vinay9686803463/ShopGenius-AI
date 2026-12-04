import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Check, ChevronDown, Search, ShoppingBag, SlidersHorizontal, Package, X } from 'lucide-react'
import products from './data/products'
import { api, productImageUrl } from './services/api'
import { useAuth } from './context/useAuth'
import { ThemeProvider } from './context/ThemeContext.jsx'
import Navbar from './components/Navbar'
import ProductCard from './components/ProductCard'
import Sidebar from './components/Sidebar'
import AIChatbot from './components/AIChatbot'
import './App.css'
import './performance.css'
import './theme.css'

const money = (amount) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 }).format(amount)
const LoginPage = lazy(() => import('./pages/Login'))
const AccountPanel = lazy(() => import('./pages/AccountPanel'))
const Checkout = lazy(() => import('./pages/Checkout'))
const AdminWorkspace = lazy(() => import('./pages/AdminWorkspace'))
const ProductDetails = lazy(() => import('./pages/ProductDetails'))

function StorefrontPage() {
  const { user, cart, addProduct, updateQuantity, removeProduct, reloadServerCart } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [catalogue, setCatalogue] = useState(products)
  const [catalogueLoading, setCatalogueLoading] = useState(true)
  const [catalogueError, setCatalogueError] = useState('')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('All products')
  const [sort, setSort] = useState('Featured')
  const [maxPrice, setMaxPrice] = useState(10000)
  const [availableOnly, setAvailableOnly] = useState(true)
  const [wishlistOnly, setWishlistOnly] = useState(false)
  const [wishlist, setWishlist] = useState(() => { try { return JSON.parse(localStorage.getItem('shopgenius-wishlist') || '[]') } catch { return [] } })
  const [showCart, setShowCart] = useState(false)
  const [showCheckout, setShowCheckout] = useState(false)
  const [showAccount, setShowAccount] = useState(false)
  const [mobileFilters, setMobileFilters] = useState(false)
  const [activeProduct, setActiveProduct] = useState(null)
  const [toast, setToast] = useState('')
  const notice = typeof location.state?.notice === 'string' ? location.state.notice : ''

  useEffect(() => { localStorage.setItem('shopgenius-wishlist', JSON.stringify(wishlist)) }, [wishlist])
  useEffect(() => { const h = (e) => setActiveProduct(e.detail); window.addEventListener('shopgenius-open-product', h); return () => window.removeEventListener('shopgenius-open-product', h) }, [])
  useEffect(() => {
    if (!notice) return undefined
    const timer = setTimeout(() => navigate(location.pathname, { replace: true, state: {} }), 2600)
    return () => clearTimeout(timer)
  }, [notice, location.pathname, navigate])

  const loadCatalogue = useCallback(async () => {
    setCatalogueLoading(true)
    setCatalogueError('')
    try {
      const { items } = await api('/products?view=listing&limit=100&page=1')
      if (items?.length) setCatalogue(items.map((item) => ({
        ...item,
        id: item._id,
        category: item.categoryName,
        price: item.pricePaise / 100,
        originalPrice: (item.compareAtPaise || item.pricePaise) / 100,
        reviews: item.reviewCount,
        stock: item.stock,
      })))
    } catch (error) {
      setCatalogueError(error.message)
    } finally {
      setCatalogueLoading(false)
    }
  }, [])
  useEffect(() => { Promise.resolve().then(loadCatalogue) }, [loadCatalogue])
  const visible = useMemo(() => {
    let list = catalogue.filter((p) => (category === 'All products' || p.category === category) && p.price <= maxPrice && (!availableOnly || p.stock > 0) && (!wishlistOnly || wishlist.includes(p.id)) && `${p.name} ${p.category}`.toLowerCase().includes(query.toLowerCase()))
    if (sort === 'Price: low to high') list = [...list].sort((a,b) => a.price-b.price)
    if (sort === 'Price: high to low') list = [...list].sort((a,b) => b.price-a.price)
    if (sort === 'Top rated') list = [...list].sort((a,b) => b.rating-a.rating)
    return list
  }, [availableOnly, catalogue, category, maxPrice, query, sort, wishlist, wishlistOnly])
  const add = useCallback(async (product, quantity = 1, variant = null) => { try { await addProduct(product, quantity, variant); setToast(`${product.name} added to bag`) } catch (error) { setToast(error.message) } setTimeout(() => setToast(''), 2600) }, [addProduct])
  const changeQuantity = useCallback(async (item, quantity) => { try { await updateQuantity(item, quantity) } catch (error) { setToast(error.message); setTimeout(() => setToast(''), 2600) } }, [updateQuantity])
  const removeFromCart = useCallback(async (item) => { try { await removeProduct(item) } catch (error) { setToast(error.message); setTimeout(() => setToast(''), 2600) } }, [removeProduct])
  const toggleWishlist = useCallback((id) => setWishlist((old) => old.includes(id) ? old.filter((item) => item !== id) : [...old, id]), [])
  const handleBuyNow = useCallback(async (product, quantity, variant) => { await add(product, quantity, variant); setShowCart(false); setShowCheckout(true) }, [add])
  const handleProductWishlist = useCallback(() => { if (activeProduct) toggleWishlist(activeProduct.id) }, [activeProduct, toggleWishlist])
  const handleSignedOut = useCallback(() => { setShowAccount(false); navigate('/login', { replace: true }) }, [navigate])
  return <div className="app-shell">
    <div className="announcement">Free delivery on orders over <b>₹1,999</b></div>
    <Navbar query={query} setQuery={setQuery} cartCount={cart.reduce((sum, item) => sum + item.qty, 0)} onCart={() => setShowCart(true)} onAdmin={() => navigate('/admin')} onAccount={() => setShowAccount(true)} user={user} wishlistActive={wishlistOnly} onWishlist={() => {setWishlistOnly((old) => !old); document.getElementById('catalogue')?.scrollIntoView({behavior:'smooth'})}} />
    <main>
      <section className="hero-banner"><div className="hero-copy"><span className="hero-kicker">THE EVERYDAY EDIT</span><h1>Everyday things,<br/><em>better chosen.</em></h1><p>Browse useful finds for your home, work and time out.</p><button className="hero-cta" onClick={() => document.getElementById('catalogue')?.scrollIntoView({behavior:'smooth'})}>Shop all products <ArrowRight size={16}/></button><div className="hero-note">A considered mix of everyday essentials</div></div>
      <div className="hero-showcase" aria-hidden="true">
        <div className="showcase-orbit"></div>
        <div className="showcase-panel">
          <span className="showcase-topline">SHOPGENIUS AI · THE EDIT</span>
          <div className="showcase-circle"></div>
          <div className="showcase-heading">GOOD<br/><em>THINGS.</em></div>
          <span className="showcase-caption">A little better, every day.</span>
          <span className="showcase-number">01 / 06</span>
        </div>
        <span className="showcase-tag showcase-tag-top">THOUGHTFULLY CHOSEN</span>
        <span className="showcase-tag showcase-tag-bottom">MADE FOR EVERYDAY</span>
      </div></section>
      <div className="trust-row"><span>Thoughtful everyday picks</span><span><i>↗</i> Free delivery over ₹1,999</span><span>Easy 7-day returns</span></div>
      <section className="collection-intro" id="catalogue"><div><p className="eyebrow">SHOP THE COLLECTION</p><h2>Find something <em>useful.</em></h2></div><p>Browse everyday products for home, work and time out.</p></section>
      {catalogueError && <p role="alert">Live products could not be loaded: {catalogueError} <button type="button" onClick={loadCatalogue}>Retry</button></p>}
      <div className="catalogue-layout"><aside className={`filters ${mobileFilters ? 'filters-open' : ''}`}><div className="filter-head"><b>Filters</b><button onClick={() => {setCategory('All products'); setMaxPrice(10000); setQuery(''); setAvailableOnly(true); setWishlistOnly(false)}}>Clear all</button><button className="filter-close" onClick={() => setMobileFilters(false)}><X size={17}/></button></div><Sidebar category={category} setCategory={setCategory} maxPrice={maxPrice} setMaxPrice={setMaxPrice} availableOnly={availableOnly} setAvailableOnly={setAvailableOnly} products={catalogue}/></aside><section className="catalogue"><div className="catalogue-toolbar"><div><button className="mobile-filter-btn" onClick={() => setMobileFilters(true)}><SlidersHorizontal size={15}/> Filters</button><span className="result-count">{wishlistOnly?'Wishlist · ':''}{catalogueLoading ? 'Loading products…' : <>Showing <b>{visible.length}</b> products</>}</span></div><label>Sort by <select value={sort} onChange={(e) => setSort(e.target.value)}><option>Featured</option><option>Top rated</option><option>Price: low to high</option><option>Price: high to low</option></select><ChevronDown size={14}/></label></div>{catalogueLoading ? <div className="product-grid" aria-label="Loading products">{Array.from({length: 6}, (_, i) => <div className="product-skeleton" key={i}><div/><span/><span/><span/></div>)}</div> : visible.length ? <div className="product-grid">{visible.map((product, i) => <ProductCard key={product.id} product={product} index={i} wished={wishlist.includes(product.id)} onWishlist={toggleWishlist} onAdd={add} onOpen={setActiveProduct}/>)}</div> : <div className="empty-results"><Search size={24}/><h3>No finds just yet</h3><p>Try another search or clear some filters.</p><button onClick={() => {setQuery(''); setCategory('All products'); setMaxPrice(10000); setAvailableOnly(true); setWishlistOnly(false)}}>Clear filters</button></div>}<div className="catalogue-bottom">You’re all caught up</div></section></div>
      <section className="concierge-promo"><div className="promo-icon"><Search size={20}/></div><div><p className="eyebrow">SHOPPING HELP</p><h2>Find the right <em>thing.</em></h2><p>Tell us what you need and get help narrowing down the options.</p></div><button onClick={() => window.dispatchEvent(new Event('open-shopgenius-chat'))}>Ask for help <ArrowRight size={16}/></button></section>
    </main>
    <footer className="footer"><div className="footer-brand"><span className="brand-mark"><ShoppingBag size={17}/></span> ShopGenius<span>AI</span><p>Useful finds for everyday life.</p></div><div><b>Explore</b><a href="#catalogue">Shop all</a><a href="#catalogue">New arrivals</a><a href="#catalogue">Our story</a></div><div><b>Need a hand?</b><a href="#">Shipping & returns</a><a href="#">Contact us</a><a href="#">FAQs</a></div><div className="newsletter"><b>Updates from the shop</b><p>New products and useful notes, occasionally.</p><form onSubmit={async(e) => {e.preventDefault(); const field=e.currentTarget.elements.email; try {const result=await api('/newsletter',{method:'POST',body:JSON.stringify({email:field.value})});setToast(result.message);field.value=''} catch(error){setToast(error.message)} setTimeout(() => setToast(''), 3000)}}><input name="email" type="email" placeholder="Your email address" required/><button aria-label="Subscribe"><ArrowRight size={16}/></button></form></div><div className="footer-legal">© 2026 ShopGenius AI · Demo storefront · All prices in INR <span>For everyday use</span></div></footer>
    <AIChatbot onAddToCart={add}/>
    {showCart && <div className="overlay" onClick={() => setShowCart(false)}><aside className="cart-drawer" onClick={(e) => e.stopPropagation()}><div className="drawer-head"><div><span className="eyebrow">YOUR GOOD FINDS</span><h2>Your bag <small>({cart.reduce((sum,item) => sum+item.qty,0)})</small></h2></div><button onClick={() => setShowCart(false)}><X size={20}/></button></div>{cart.length ? <><div className="cart-items">{cart.map((item,i) => <div className="cart-item" key={item.lineId||item.id}><div className={`cart-thumb product-visual visual-${i % 6}`}>{item.images?.[0]?<img className="product-photo" src={productImageUrl(item.images[0], 120)} alt="" width="120" height="120" loading="lazy" decoding="async"/>:<Package size={20} strokeWidth={1.25}/>}</div><div className="cart-info"><b>{item.name}</b><small>{item.category}</small>{item.variant && (typeof item.variant === 'string' ? <small className="cart-variant">{item.variant}</small> : (item.variant.attributes || item.variant.id) && <small className="cart-variant">{Object.entries(item.variant.attributes || {}).map(([key, value]) => `${key}: ${value}`).join(' · ') || item.variant.id}</small>)}<div className="cart-qty"><button onClick={() => changeQuantity(item,Math.max(1,item.qty-1))}>−</button><span>{item.qty}</span><button onClick={() => changeQuantity(item,item.qty+1)}>+</button></div></div><strong>{money(item.price * item.qty)}</strong><button className="remove-item" onClick={() => removeFromCart(item)}>Remove</button></div>)}</div><div className="cart-summary"><p><span>Subtotal</span><b>{money(cart.reduce((sum,item) => sum+item.price*item.qty,0))}</b></p><small>Shipping is calculated at checkout. Free delivery over ₹1,999.</small><button className="checkout-btn" onClick={() => {setShowCart(false); setShowCheckout(true)}}>Continue to checkout <ArrowRight size={16}/></button></div></> : <div className="cart-empty"><ShoppingBag size={30}/><h3>Your bag is taking a little break</h3><p>Let’s find something lovely to bring home.</p><button onClick={() => setShowCart(false)}>Browse the collection</button></div>}</aside></div>}
    {activeProduct && <div className="product-detail-overlay" onClick={() => setActiveProduct(null)}><div className="product-detail-stop" onClick={(e) => e.stopPropagation()}><Suspense fallback={<div className="product-details-loading">Loading product…</div>}><ProductDetails product={activeProduct} user={user} onBack={() => setActiveProduct(null)} onAddToCart={add} onBuyNow={handleBuyNow} onViewProduct={setActiveProduct} onWishlist={handleProductWishlist} wished={wishlist.includes(activeProduct.id)} /></Suspense></div></div>}

    {showCheckout && user && <Suspense fallback={<div role="status" className="section-loading">Loading checkout…</div>}><Checkout cart={cart} user={user} onClose={() => {setShowCheckout(false); reloadServerCart().catch(()=>{})}} onComplete={() => reloadServerCart().catch(()=>{})}/></Suspense>}
    {showAccount && user && <Suspense fallback={<div role="status" className="section-loading">Loading account…</div>}><AccountPanel onClose={() => setShowAccount(false)} onSignedOut={handleSignedOut}/></Suspense>}
    {toast && <div className="toast"><Check size={16}/>{toast}</div>}
  </div>
}

function ProtectedRoute({ children, adminOnly = false }) {
  const { user, authReady } = useAuth()
  const location = useLocation()
  if (!authReady) return <div role="status" className="section-loading">Checking your session…</div>
  if (!user) return <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}${location.hash}` }} />
  if (adminOnly && user.role !== 'admin') return <Navigate to="/" replace state={{ notice: 'This account does not have administrator access.' }} />
  return children
}

function AdminPage() {
  const navigate = useNavigate()
  return <Suspense fallback={<div role="status" className="section-loading">Loading admin workspace…</div>}><AdminWorkspace onBack={() => navigate('/')} /></Suspense>
}

export default function App() {
  const { authReady } = useAuth()
  return (
    <ThemeProvider>
      <Routes>
        <Route path="/login" element={<Suspense fallback={<div role="status" className="section-loading">Loading…</div>}><LoginPage key="login" initialMode="login" /></Suspense>} />
        <Route path="/register" element={<Suspense fallback={<div role="status" className="section-loading">Loading…</div>}><LoginPage key="register" initialMode="register" /></Suspense>} />
        <Route path="/admin" element={<ProtectedRoute adminOnly><AdminPage /></ProtectedRoute>} />
        <Route path="/*" element={<ProtectedRoute><StorefrontPage /></ProtectedRoute>} />
      </Routes>
      {!authReady && <div role="status" className="section-loading">Checking your session…</div>}
    </ThemeProvider>
  )
}
