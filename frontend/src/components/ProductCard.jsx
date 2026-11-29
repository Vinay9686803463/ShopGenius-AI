import { Heart, ShoppingBag, Headphones, Footprints, Watch, Backpack, Glasses, Package } from 'lucide-react'
const productIcons = [Headphones, Footprints, Watch, Backpack, Footprints, Glasses]
export default function ProductCard({ product, index, wished, onWishlist, onAdd, onOpen }) {
  const productName = `${product.name} ${product.category}`.toLowerCase()
  const ProductIcon = productName.includes('headphone') ? Headphones
    : /shoe|sneaker|footwear/.test(productName) ? Footprints
      : productName.includes('watch') ? Watch
        : productName.includes('backpack') ? Backpack
          : productName.includes('sunglasses') ? Glasses
            : productIcons[index % productIcons.length] || Package
  return <article className="product-card"><div className={`product-visual visual-${index % 6}`} onClick={onOpen} role="button" tabIndex={0} onKeyDown={(e) => e.key==='Enter' && onOpen()} aria-label={`View ${product.name}`}>{product.images?.[0]?<img className="product-photo" src={product.images[0]} alt={product.name}/>:<ProductIcon className="visual-symbol" size={44} strokeWidth={1.25}/>}<button className={`wish-btn ${wished?'wished':''}`} onClick={(e) => {e.stopPropagation(); onWishlist()}} aria-label={wished?'Remove from wishlist':'Add to wishlist'}><Heart size={17} fill={wished?'currentColor':'none'}/></button>{product.badge && <span className="product-badge"><span>Good find</span><span aria-hidden="true"> · </span>{product.badge}</span>}<button className="quick-add" disabled={product.stock===0} onClick={(e) => {e.stopPropagation(); onAdd()}}>{product.stock===0?'Sold out':<>Quick add <ShoppingBag size={14}/></>}</button></div><div className="product-info"><div className="product-info-top"><span className="product-category">{product.category}</span><span className="rating">★ {product.rating} <small>({product.reviews})</small></span></div><button className="product-name" onClick={onOpen}>{product.name}</button><div className="price-row"><b>₹{product.price.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})}</b><del>₹{product.originalPrice.toLocaleString('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2})}</del>{product.originalPrice>product.price&&<span className="discount">{Math.round((1-product.price/product.originalPrice)*100)}% off</span>}</div></div></article>
}
