import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Heart, ShoppingBag, Truck, RotateCcw, ShieldCheck, ZoomIn } from 'lucide-react'
import { api, money, normalizeProduct, productImageUrl } from '../services/api'
import { useAuth } from '../context/useAuth'
import './ProductDetails.css'

function attributeEntries(variant) {
  if (!variant?.attributes) return []
  if (variant.attributes instanceof Map) return [...variant.attributes.entries()]
  return Object.entries(variant.attributes || {})
}

function findMappedImage(mapping, value) {
  if (!mapping || typeof mapping !== 'object' || !value) return null
  const key = Object.keys(mapping).find((item) => String(item).trim().toLowerCase() === String(value).trim().toLowerCase())
  return key ? mapping[key] : null
}

function selectedAttribute(selectedAttributes, predicate) {
  const entry = Object.entries(selectedAttributes || {}).find(([key]) => predicate(String(key)))
  return entry ? entry[1] : null
}

export default function ProductDetails({ product: initialProduct, onBack, onAddToCart, onBuyNow, onViewProduct, wished, onWishlist }) {
  const { user } = useAuth()
  const [product, setProduct] = useState(initialProduct ? normalizeProduct(initialProduct) : null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [activeImage, setActiveImage] = useState(0)
  const [zoomed, setZoomed] = useState(false)
  const [quantity, setQuantity] = useState(1)
  const [selectedAttributes, setSelectedAttributes] = useState({})
  const [reviews, setReviews] = useState([])
  const [distribution, setDistribution] = useState([])
  const [reviewSort, setReviewSort] = useState('newest')
  const [related, setRelated] = useState([])
  const [reviewForm, setReviewForm] = useState({ rating: 5, title: '', body: '' })
  const [reviewError, setReviewError] = useState('')
  const [submittingReview, setSubmittingReview] = useState(false)

  useEffect(() => {
    let alive = true
    api(`/products/${initialProduct.id || initialProduct._id}`)
      .then(({ product: full }) => {
        if (!alive) return
        const normalized = normalizeProduct(full)
        setProduct(normalized)
        setActiveImage(0)
        setSelectedAttributes({})
        setQuantity(1)
      })
      .catch((err) => { if (alive) setError(err.message) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [initialProduct.id, initialProduct._id])

  useEffect(() => {
    if (!product?.id) return
    let alive = true
    api(`/products/${product.id}/reviews?sort=${reviewSort}`)
      .then(({ reviews: items, distribution: dist }) => {
        if (!alive) return
        setReviews(items || [])
        setDistribution(dist || [])
      })
      .catch(() => {})
    return () => { alive = false }
  }, [product?.id, reviewSort])

  useEffect(() => {
    if (!product?.id) return
    let alive = true
    api(`/products?view=listing&category=${encodeURIComponent(product.category)}&limit=8`)
      .then(({ items }) => {
        if (!alive) return
        setRelated((items || []).map(normalizeProduct).filter((item) => item.id !== product.id).slice(0, 6))
      })
      .catch(() => {})
    return () => { alive = false }
  }, [product?.id, product?.category])

  const variants = useMemo(() => (Array.isArray(product?.variants) ? product.variants.filter((variant) => variant.active !== false) : []), [product])
  const attributeGroups = useMemo(() => {
    const groups = new Map()
    for (const variant of variants) {
      for (const [rawKey, rawValue] of attributeEntries(variant)) {
        const key = String(rawKey || '').trim()
        const value = String(rawValue || '').trim()
        if (!key || !value) continue
        const normalizedKey = key.toLowerCase()
        if (!groups.has(normalizedKey)) groups.set(normalizedKey, { key, values: new Map() })
        groups.get(normalizedKey).values.set(value.toLowerCase(), value)
      }
    }
    return Object.fromEntries([...groups.values()].map(({ key, values }) => [key, [...values.values()]]))
  }, [variants])

  const selectedVariant = useMemo(() => {
    if (!variants.length) return null
    const selectedValue = (key) => {
      const match = Object.keys(selectedAttributes).find((item) => item.trim().toLowerCase() === String(key).trim().toLowerCase())
      return match ? selectedAttributes[match] : ''
    }
    return variants.find((variant) => attributeEntries(variant).every(([key, value]) => String(selectedValue(key)).trim().toLowerCase() === String(value || '').trim().toLowerCase())) || null
  }, [variants, selectedAttributes])

  const displayPrice = selectedVariant?.pricePaise != null ? selectedVariant.pricePaise / 100 : product?.price
  const displayCompare = selectedVariant?.compareAtPaise != null ? selectedVariant.compareAtPaise / 100 : product?.originalPrice
  const displayStock = selectedVariant != null ? Number(selectedVariant.stock || 0) : Number(product?.stock || 0)
  const discount = displayCompare && displayPrice && displayCompare > displayPrice
    ? Math.round((1 - displayPrice / displayCompare) * 100)
    : 0
  const selectedSize = selectedAttribute(selectedAttributes, (key) => /size/i.test(key))
  const selectedColor = selectedAttribute(selectedAttributes, (key) => /color/i.test(key) && !/frame|lens/i.test(key))
  const selectedCapacity = selectedAttribute(selectedAttributes, (key) => /capacity/i.test(key))
  const selectedConnectivity = selectedAttribute(selectedAttributes, (key) => /connectivity/i.test(key))
  const selectedNoiseCancellation = selectedAttribute(selectedAttributes, (key) => /noise.*cancellation/i.test(key))
  const selectedFrameColor = selectedAttribute(selectedAttributes, (key) => /frame.*color/i.test(key))
  const selectedLensColor = selectedAttribute(selectedAttributes, (key) => /lens.*color/i.test(key))
  const selectedStrapType = selectedAttribute(selectedAttributes, (key) => /strap/i.test(key))
  const sizeImage = findMappedImage(product?.sizeImages, selectedSize)
  const colorImage = findMappedImage(product?.colorImages, selectedColor)
  const connectivityImage = findMappedImage(product?.connectivityImages, selectedConnectivity)
  const noiseCancellationImage = findMappedImage(product?.noiseCancellationImages, selectedNoiseCancellation)
  const capacityImage = findMappedImage(product?.capacityImages, selectedCapacity)
  const frameColorImage = findMappedImage(product?.frameColorImages, selectedFrameColor)
  const lensColorImage = findMappedImage(product?.lensColorImages, selectedLensColor)
  const strapTypeImage = findMappedImage(product?.strapTypeImages, selectedStrapType)

  // Keep the selected attribute images separate from the product gallery so each
  // color can become the main image without replacing general product photography.
  const mappedImages = [
    { type: 'color', image: colorImage },
    { type: 'connectivity', image: connectivityImage },
    { type: 'noiseCancellation', image: noiseCancellationImage },
    { type: 'size', image: sizeImage },
    { type: 'capacity', image: capacityImage },
    { type: 'frameColor', image: frameColorImage },
    { type: 'lensColor', image: lensColorImage },
    { type: 'strapType', image: strapTypeImage },
  ].filter((entry) => entry.image)
  const hasColorConnectivityNoiseSelection = Boolean(selectedColor && selectedConnectivity && selectedNoiseCancellation)
  const hasStrapTypeAttribute = Object.keys(attributeGroups).some((key) => /strap/i.test(key))
  const orderedMappedImages = hasStrapTypeAttribute
    ? [
        ...mappedImages.filter((entry) => entry.type === 'color').map((entry) => entry.image),
        ...mappedImages.filter((entry) => entry.type === 'strapType').map((entry) => entry.image),
        ...mappedImages.filter((entry) => entry.type !== 'color' && entry.type !== 'strapType').map((entry) => entry.image),
      ]
    : hasColorConnectivityNoiseSelection
      ? [colorImage, connectivityImage, noiseCancellationImage].filter(Boolean)
      : mappedImages.map((entry) => entry.image)
  const variantImages = selectedVariant?.images?.length ? selectedVariant.images : []
  const imageSequence = variantImages.length
    ? [...variantImages, ...orderedMappedImages.filter((image) => !variantImages.includes(image))]
    : orderedMappedImages
  const gallery = [...new Set([
    ...(selectedColor && colorImage ? [colorImage] : []),
    ...imageSequence,
    ...((product?.images) || []),
  ])]
  const needsVariantSelection = variants.length > 0
  const variantReady = !needsVariantSelection || !!selectedVariant

  const chooseAttribute = (key, value) => {
    // Changing one attribute (e.g. Size) never resets the other attributes (e.g. Color).
    setSelectedAttributes((current) => {
      const next = Object.fromEntries(Object.entries(current).filter(([item]) => item.trim().toLowerCase() !== key.trim().toLowerCase()))
      return { ...next, [key]: value }
    })
    setActiveImage(0)
  }

  const handleAddToCart = async () => {
    if (!variantReady) {
      setError('Please select all available options.')
      return
    }
    if (displayStock < quantity) {
      setError('Not enough stock for the selected quantity.')
      return
    }
    setError('')
    await onAddToCart(product, quantity, selectedVariant ? {
      id: selectedVariant._id ? String(selectedVariant._id) : undefined,
      attributes: Object.fromEntries(attributeEntries(selectedVariant)),
      pricePaise: selectedVariant.pricePaise,
      stock: selectedVariant.stock,
    } : null)
  }

  const submitReview = async (event) => {
    event.preventDefault()
    if (!user) {
      setReviewError('Sign in to write a review.')
      return
    }
    setSubmittingReview(true)
    setReviewError('')
    try {
      await api(`/products/${product.id}/reviews`, {
        method: 'POST',
        body: JSON.stringify({ rating: reviewForm.rating, title: reviewForm.title, body: reviewForm.body }),
      })
      setReviewForm({ rating: 5, title: '', body: '' })
      const { reviews: items, distribution: dist } = await api(`/products/${product.id}/reviews?sort=${reviewSort}`)
      setReviews(items || [])
      setDistribution(dist || [])
      const refreshed = await api(`/products/${product.id}`)
      setProduct(normalizeProduct(refreshed.product))
    } catch (err) {
      setReviewError(err.message)
    } finally {
      setSubmittingReview(false)
    }
  }

  const vote = async (reviewId, helpful) => {
    try {
      const { review } = await api(`/reviews/${reviewId}/vote`, { method: 'POST', body: JSON.stringify({ helpful }) })
      setReviews((current) => current.map((item) => item._id === reviewId ? { ...item, ...review } : item))
    } catch { /* Ignore voting errors in the UI. */ }
  }

  if (loading) return <div className="product-details-loading">Loading product…</div>
  if (error && !product) return <div className="product-details-error">{error}</div>
  if (!product) return null

  const specs = product.specifications && typeof product.specifications === 'object' ? Object.entries(product.specifications) : []

  return (
    <section className="product-details">
      <button className="product-details-back" onClick={onBack}><ArrowLeft size={17} /> Back to shop</button>
      {error && <div className="form-error product-details-error">{error}</div>}
      <div className="product-details-grid">
        <div className="product-gallery">
          <div className={`product-gallery-main ${zoomed ? 'zoomed' : ''}`} onMouseEnter={() => setZoomed(true)} onMouseLeave={() => setZoomed(false)}>
            {gallery[activeImage] ? <img src={productImageUrl(gallery[activeImage], 1200)} alt={product.name} width="1200" height="1200" fetchPriority="high" decoding="async" /> : <ShoppingBag size={64} strokeWidth={1} />}
          </div>
          {gallery.length > 1 && (
            <div className="product-gallery-thumbs">
              {gallery.map((image, index) => (
                <button key={`${image}-${index}`} className={index === activeImage ? 'active' : ''} onClick={() => setActiveImage(index)}>
                  <img src={productImageUrl(image, 160)} alt="" width="160" height="160" loading="lazy" decoding="async" />
                </button>
              ))}
            </div>
          )}
          <p className="product-gallery-hint"><ZoomIn size={14} /> Hover image to zoom</p>
        </div>

        <div className="product-summary">
          <p className="product-brand">{product.brand}</p>
          <h1>{product.name}</h1>
          <div className="product-rating-line">
            <span className="stars">{'★'.repeat(Math.round(product.rating || 0))}{'☆'.repeat(5 - Math.round(product.rating || 0))}</span>
            <span>{(product.rating || 0).toFixed(1)}</span>
            <button onClick={() => document.getElementById('reviews')?.scrollIntoView({ behavior: 'smooth' })}>{product.reviews} reviews</button>
          </div>
          <div className="product-price-line">
            <strong>{money(displayPrice)}</strong>
            {displayCompare > displayPrice && <del>{money(displayCompare)}</del>}
            {discount > 0 && <span className="discount-badge">{discount}% off</span>}
          </div>
          <p className="product-availability">{displayStock > 0 ? `${displayStock} in stock` : 'Currently unavailable'}</p>
          <p className="product-description">{product.description}</p>

          {Object.entries(attributeGroups).map(([key, values]) => (
            <div className="variant-group" key={key}>
              <div className="variant-group-head"><b>{key}</b>{selectedAttributes[key] && <span>{selectedAttributes[key]}</span>}</div>
              <div className="variant-options">
                {values.map((value) => {
                  const candidateSelections = { ...selectedAttributes, [key]: value }
                  const available = variants.some((variant) => {
                    const matchesSelection = attributeEntries(variant).every(([attributeKey, attributeValue]) => {
                      const selectedKey = Object.keys(candidateSelections).find((item) => item.trim().toLowerCase() === attributeKey.trim().toLowerCase())
                      return !selectedKey || String(candidateSelections[selectedKey]).trim().toLowerCase() === String(attributeValue).trim().toLowerCase()
                    })
                    return matchesSelection && Number(variant.stock || 0) > 0
                  })
                  return (
                    <button
                      key={value}
                      className={`${selectedAttributes[key] === value ? 'selected' : ''} ${available ? '' : 'unavailable'}`}
                      disabled={!available}
                      onClick={() => chooseAttribute(key, value)}
                    >
                      {value}
                    </button>
                  )
                })}
              </div>
            </div>
          ))}

          <div className="quantity-row">
            <label>Quantity
              <select value={quantity} onChange={(event) => setQuantity(Number(event.target.value))}>
                {Array.from({ length: Math.max(1, Math.min(10, displayStock || 1)) }, (_, index) => index + 1).map((value) => (
                  <option key={value} value={value}>{value}</option>
                ))}
              </select>
            </label>
          </div>

          <div className="product-actions">
            <button className="checkout-btn" disabled={!variantReady || displayStock < 1} onClick={handleAddToCart}>
              <ShoppingBag size={16} /> Add to bag
            </button>
            <button className="hero-cta product-buy-now" disabled={!variantReady || displayStock < 1} onClick={async () => { if (onBuyNow) await onBuyNow(product, quantity, selectedVariant ? { id: selectedVariant._id ? String(selectedVariant._id) : undefined, attributes: Object.fromEntries(attributeEntries(selectedVariant)), pricePaise: selectedVariant.pricePaise, stock: selectedVariant.stock } : null); else await handleAddToCart() }}>
              Buy now
            </button>
            <button className={`wish-btn product-wish ${wished ? 'wished' : ''}`} onClick={onWishlist} aria-label="Wishlist">
              <Heart size={18} fill={wished ? 'currentColor' : 'none'} />
            </button>
          </div>

          <div className="product-meta-cards">
            <div><Truck size={17} /><span>Free delivery over ₹1,999</span></div>
            <div><RotateCcw size={17} /><span>Easy 7-day returns</span></div>
            <div><ShieldCheck size={17} /><span>Secure checkout</span></div>
          </div>
        </div>
      </div>

      {specs.length > 0 && (
        <div className="product-specs">
          <h2>Product specifications</h2>
          <dl>
            {specs.map(([key, value]) => (
              <div key={key}><dt>{key}</dt><dd>{Array.isArray(value) ? value.join(', ') : String(value)}</dd></div>
            ))}
          </dl>
        </div>
      )}

      {product.features?.length > 0 && (
        <div className="product-features">
          <h2>Features</h2>
          <ul>{product.features.map((feature) => <li key={feature}>{feature}</li>)}</ul>
        </div>
      )}

      <div className="product-related">
        <h2>Related products</h2>
        <div className="product-related-grid">
          {related.map((item) => (
            <button key={item.id} className="product-related-card" onClick={() => onViewProduct ? onViewProduct(item) : onBack()}>
              <span>{item.images?.[0] ? <img src={productImageUrl(item.images[0], 320)} alt={item.name} width="320" height="320" loading="lazy" decoding="async" /> : <ShoppingBag size={24} />}</span>
              <b>{item.name}</b>
              <small>{money(item.price)}</small>
            </button>
          ))}
        </div>
      </div>

      <div className="product-reviews" id="reviews">
        <div className="review-summary">
          <h2>Customer reviews</h2>
          <div className="review-average">
            <strong>{(product.rating || 0).toFixed(1)}</strong>
            <div>
              <span className="stars">{'★'.repeat(Math.round(product.rating || 0))}{'☆'.repeat(5 - Math.round(product.rating || 0))}</span>
              <small>{product.reviews} ratings</small>
            </div>
          </div>
          <div className="review-distribution">
            {distribution.map((item) => (
              <div key={item.star} className="review-dist-row">
                <span>{item.star} star</span>
                <div><i style={{ width: `${product.reviews ? (item.count / product.reviews) * 100 : 0}%` }} /></div>
                <span>{item.count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="review-sort">
          <label>Sort by
            <select value={reviewSort} onChange={(event) => setReviewSort(event.target.value)}>
              <option value="newest">Newest</option>
              <option value="highest">Highest rated</option>
              <option value="lowest">Lowest rated</option>
              <option value="helpful">Most helpful</option>
            </select>
          </label>
        </div>

        <div className="review-list">
          {reviews.length === 0 && <p className="admin-empty-inline">No reviews yet. Be the first to review this product.</p>}
          {reviews.map((review) => (
            <article key={review._id} className="review-card">
              <div className="review-card-head">
                <b>{review.user?.name || 'Customer'}</b>
                {review.verifiedPurchase && <span className="verified-badge">Verified purchase</span>}
                <span className="review-date">{new Date(review.createdAt).toLocaleDateString('en-IN')}</span>
              </div>
              <div className="stars">{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</div>
              {review.title && <h3>{review.title}</h3>}
              {review.body && <p>{review.body}</p>}
              {review.images?.length > 0 && <div className="review-images">{review.images.map((image) => <img key={image} src={image} alt="" />)}</div>}
              <div className="review-votes">
                <span>Helpful?</span>
                <button onClick={() => vote(review._id, true)}>Yes ({review.helpfulCount || 0})</button>
                <button onClick={() => vote(review._id, false)}>No ({review.notHelpfulCount || 0})</button>
              </div>
            </article>
          ))}
        </div>

        <form className="review-form" onSubmit={submitReview}>
          <h3>Write a review</h3>
          {!user && <p className="auth-switch">Sign in to submit a review.</p>}
          <label>Rating
            <select value={reviewForm.rating} onChange={(event) => setReviewForm((current) => ({ ...current, rating: Number(event.target.value) }))}>
              {[5, 4, 3, 2, 1].map((value) => <option key={value} value={value}>{value} star{value > 1 ? 's' : ''}</option>)}
            </select>
          </label>
          <label>Title <input value={reviewForm.title} onChange={(event) => setReviewForm((current) => ({ ...current, title: event.target.value }))} maxLength={120} /></label>
          <label>Review <textarea rows="4" value={reviewForm.body} onChange={(event) => setReviewForm((current) => ({ ...current, body: event.target.value }))} maxLength={2000} /></label>
          {reviewError && <div className="form-error">{reviewError}</div>}
          <button className="checkout-btn" type="submit" disabled={submittingReview || !user}>{submittingReview ? 'Submitting…' : 'Submit review'}</button>
        </form>
      </div>
    </section>
  )
}
