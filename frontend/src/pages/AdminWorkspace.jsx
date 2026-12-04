import { useCallback, useEffect, useRef, useState } from 'react'
import { BarChart3, Box, ImagePlus, LayoutDashboard, LogOut, Mail, PackageCheck, Plus, RotateCcw, Save, Star, Trash2, Users, X } from 'lucide-react'
import LoadingState from '../components/LoadingState'
import ThemeToggle from '../components/ThemeToggle'
import { api, jsonBody, money } from '../services/api'
import { applyVariantSkus, buildAttributeImageEditors, findMappedImage, generateSku, generateVariantCombinations, hasExpectedProductVariants, mergeVariantCombinations, parseValues, selectedColorValue, variantSignature } from '../services/variants'
import { useAuth } from '../context/useAuth'

const nav = [['overview','Overview',LayoutDashboard],['products','Products',Box],['categories','Categories',Box],['inventory','Inventory',BarChart3],['orders','Orders',PackageCheck],['customers','Customers',Users],['reviews','Reviews & Ratings',Star],['returns','Returns & Refunds',RotateCcw],['emails','Email Notifications',Mail]]

function variantTemplateForCategory(categoryName, productName) {
  const product = String(productName || '').toLowerCase()
  if (product.includes('sneaker')) return [{ name: 'Size', values: ['6', '7', '8', '9', '10'] }, { name: 'Color', values: ['Maroon / Burgundy', 'Black', 'Navy Blue', 'Cream White'] }]
  if (product.includes('smart watch')) return [{ name: 'Color', values: ['Black', 'Silver', 'Rose Gold', 'White'] }, { name: 'Strap Type', values: ['Silicone', 'Metal'] }]
  if (product.includes('headphone')) return [{ name: 'Color', values: ['Black', 'White', 'Blue'] }, { name: 'Connectivity', values: ['Bluetooth', 'Wired'] }, { name: 'Noise Cancellation', values: ['Standard', 'ANC'] }]
  const value = String(categoryName || '').toLowerCase()
  if (value.includes('fashion') || value.includes('cloth')) return [{ name: 'Size', values: ['XS', 'S', 'M', 'L', 'XL', 'XXL'] }, { name: 'Color', values: [] }]
  if (value.includes('footwear') || value.includes('shoe')) return [{ name: 'Size', values: ['UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10'] }, { name: 'Color', values: [] }]
  if (value.includes('electronic')) return [{ name: 'Color', values: [] }, { name: 'Connectivity', values: [] }, { name: 'Warranty', values: [] }]
  if (value.includes('accessor')) return [{ name: 'Color', values: [] }, { name: 'Material', values: [] }, { name: 'Style', values: [] }]
  return []
}

function isSupportedImage(file) {
  return ['image/jpeg', 'image/png', 'image/webp', 'image/avif'].includes(file.type) && file.size <= 5 * 1024 * 1024
}

async function imageSignature(file) {
  if (!globalThis.crypto?.subtle) throw new Error('Secure image deduplication is unavailable in this browser.')
  const digest = await globalThis.crypto.subtle.digest('SHA-256', await file.arrayBuffer())
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

function imageFilename(url) {
  try {
    const filename = decodeURIComponent(new URL(url).pathname.split('/').pop() || '')
    return filename.replace(/-[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}(?=\.)/i, '')
  } catch {
    return 'Uploaded image'
  }
}

function AttributeImageEditor({ title, values, mapping, busy, upload, remove }) {
  if (!values.length) return null
  return (
    <div className="color-image-editor">
      <b>{title}</b>
      {values.map((value) => {
        const url = findMappedImage(mapping, value)
        return (
          <div className="color-image-row" key={value}>
            <span>{value}</span>
            {url ? <><img src={url} alt={`${title} ${value}`} /><small>{imageFilename(url)}</small></> : <span className="admin-empty-inline">No image</span>}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              aria-label={`Upload ${title} image for ${value}`}
              data-image-mapping={title}
              data-image-value={value}
              disabled={busy}
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) upload(file, value)
                event.target.value = ''
              }}
            />
            <button type="button" onClick={() => remove(value)}>Remove</button>
          </div>
        )
      })}
    </div>
  )
}

function verifySavedProduct(expected, saved) {
  if (!saved) throw new Error('The saved product could not be reloaded from the backend.')

  for (const field of ['name', 'brand', 'categoryName', 'description', 'pricePaise', 'active']) {
    if (saved[field] !== expected[field]) throw new Error(`The backend did not persist the product ${field}.`)
  }
  if (expected.compareAtPaise !== undefined && saved.compareAtPaise !== expected.compareAtPaise) {
    throw new Error('The backend did not persist the compare-at price.')
  }
  if (JSON.stringify(saved.images || []) !== JSON.stringify(expected.images || [])) {
    throw new Error('The backend did not persist the product gallery images.')
  }
  if (JSON.stringify(saved.specifications || {}) !== JSON.stringify(expected.specifications || {})) {
    throw new Error('The backend did not persist the product specifications.')
  }

  for (const field of ['colorImages', 'connectivityImages', 'sizeImages', 'capacityImages', 'frameColorImages', 'lensColorImages', 'noiseCancellationImages', 'strapTypeImages']) {
    const normalize = (mapping) => Object.entries(mapping || {})
      .map(([key, url]) => [key.trim().toLowerCase(), url])
      .sort(([left], [right]) => left.localeCompare(right))
    if (JSON.stringify(normalize(saved[field])) !== JSON.stringify(normalize(expected[field]))) {
      throw new Error(`The backend did not persist the ${field} image references.`)
    }
  }

  const actualVariants = Array.isArray(saved.variants) ? saved.variants : []
  if (actualVariants.length !== expected.variants.length) throw new Error('The backend did not persist all product variants.')
  const actualBySignature = new Map(actualVariants.map((variant) => [variantSignature(variant.attributes), variant]))
  if (actualBySignature.size !== actualVariants.length) throw new Error('The backend returned duplicate product variants.')
  const skus = new Set()
  for (const variant of expected.variants) {
    const persisted = actualBySignature.get(variantSignature(variant.attributes))
    if (!persisted
      || persisted.sku !== variant.sku
      || Number(persisted.stock) !== variant.stock
      || persisted.active !== variant.active
      || (variant._id && String(persisted._id) !== String(variant._id))) {
      throw new Error('The backend did not persist the variant ID, SKU, active status, or stock quantity.')
    }
    const sku = String(persisted.sku || '').trim().toLowerCase()
    if (!sku || skus.has(sku)) throw new Error('The backend returned missing or duplicate variant SKUs.')
    skus.add(sku)
    const color = selectedColorValue(persisted.attributes)
    const colorImage = findMappedImage(expected.colorImages, color)
    if (colorImage && (findMappedImage(saved.colorImages, color) !== colorImage || !(persisted.images || []).includes(colorImage))) {
      throw new Error('The backend did not link the selected color image to every matching variant.')
    }
  }
}

const emptyProduct={name:'',brand:'ShopGenius',categoryName:'',description:'',price:'',compareAt:'',stock:'0',images:[],active:true,specificationsText:'{}',colorImages:{},connectivityImages:{},sizeImages:{},capacityImages:{},frameColorImages:{},lensColorImages:{},noiseCancellationImages:{},strapTypeImages:{}}
export default function AdminWorkspace({ onBack }) {
  const { logout, user } = useAuth()
  const [section,setSection]=useState('overview')
  const [dashboard,setDashboard]=useState(null)
  const [analytics,setAnalytics]=useState([])
  const [products,setProducts]=useState([])
  const [categories,setCategories]=useState([])
  const [inventory,setInventory]=useState([])
  const [orders,setOrders]=useState([])
  const [customers,setCustomers]=useState([])
  const [returns,setReturns]=useState([])
  const [returnStatusFilter,setReturnStatusFilter]=useState('')
  const [selectedReturn,setSelectedReturn]=useState(null)
  const [emailStats,setEmailStats]=useState(null)
  const [emailNotifications,setEmailNotifications]=useState([])
  const [reviews,setReviews]=useState([])
  const [variantAttributes,setVariantAttributes]=useState([])
  const [variantRows,setVariantRows]=useState([])
  const [editing,setEditing]=useState(null)
  const [form,setForm]=useState(emptyProduct)
  const [categoryName,setCategoryName]=useState('')
  const [busy,setBusy]=useState(false)
  const [error,setError]=useState('')
  const [notice,setNotice]=useState('')
  const uploadedImageRefs=useRef(new Map())
  const [originalStock,setOriginalStock]=useState(null)
  const [loading,setLoading]=useState(false)
  const [loadingMessage,setLoadingMessage]=useState('Please wait, loading dashboard...')

  const load = useCallback(async()=>{
    const messages={'overview':'Please wait, loading dashboard...','products':'Please wait, loading products...','categories':'Please wait, loading categories...','inventory':'Please wait, loading inventory...','orders':'Please wait, loading orders...','customers':'Please wait, loading customers...','returns':'Please wait, loading returns and replacements...','emails':'Please wait, loading email notifications...'}
    setLoadingMessage(messages[section]||'Please wait, loading...')
    setLoading(true)
    try {
      if(section==='overview'){const [stats,trend]=await Promise.all([api('/admin/dashboard'),api('/admin/analytics')]);setDashboard(stats);setAnalytics(trend.sales||[])}
      if(section==='products'){const [items,cats]=await Promise.all([api('/products?limit=100'),api('/categories')]);setProducts(items.items||[]);setCategories(cats.categories||[])}
      if(section==='categories'){const data=await api('/categories');setCategories(data.categories||[])}
      if(section==='inventory'){const data=await api('/admin/inventory');setInventory(data.items||[])}
      if(section==='orders'){const data=await api('/admin/orders');setOrders(data.orders||[])}
      if(section==='customers'){const data=await api('/admin/customers');setCustomers(data.customers||[])}
      if(section==='returns'){const data=await api(`/admin/returns${returnStatusFilter?`?status=${returnStatusFilter}`:''}`);setReturns(data.requests||[])}
      if(section==='emails'){const data=await api('/admin/emails');setEmailStats(data.stats);setEmailNotifications(data.notifications||[])}
      if(section==='reviews'){const data=await api('/admin/reviews');setReviews(data.reviews||[])}
    } catch(e){setError(e.message)} finally {setLoading(false)}
  },[section,returnStatusFilter])
  // This effect synchronizes the selected admin section with API data.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(()=>{load()},[load])
  async function generateDescription(){setBusy(true);setError('');setNotice('');try{if(!form.name.trim())throw new Error('Enter a product name before generating a description.');const data=await api('/admin/ai/description',{method:'POST',body:jsonBody({name:form.name,brand:form.brand,categoryName:form.categoryName,pricePaise:form.price?Math.round(Number(form.price)*100):undefined})});setForm((old)=>({...old,description:data.description||old.description}));setNotice('AI description generated. Review it before saving.')}catch(err){setError(err.message)}finally{setBusy(false)}}
  async function submitProduct(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setNotice('')
    try {
      let specifications
      try {
        specifications = form.specificationsText ? JSON.parse(form.specificationsText) : {}
      } catch {
        throw new Error('Specifications must be valid JSON.')
      }

      const order = variantAttributes.map((attr) => attr.name.trim()).filter(Boolean)
      const normalizedNames = order.map((name) => name.toLowerCase())
      if (new Set(normalizedNames).size !== normalizedNames.length) {
        throw new Error('Each variant attribute must have a unique name.')
      }

      const colorImages = form.colorImages || {}
      const variants = applyVariantSkus(form.name, variantRows.map((row) => {
        const attributes = row.attributes || {}
        return {
          _id: row._id || undefined,
          sku: row.sku,
          name: row.name ?? Object.values(attributes).join(' / '),
          attributes,
          pricePaise: row.price === '' || row.price == null ? undefined : Math.round(Number(row.price) * 100),
          compareAtPaise: row.compareAt === '' || row.compareAt == null ? undefined : Math.round(Number(row.compareAt) * 100),
          stock: Number(row.stock ?? 0),
          images: row.images || [],
          active: row.active !== false,
        }
      }), variantRows)
      const signatures = variants.map((variant) => variantSignature(variant.attributes))
      if (new Set(signatures).size !== signatures.length) {
        throw new Error('Duplicate variant combinations are not allowed.')
      }
      if (!hasExpectedProductVariants(form.name, variants)) {
        throw new Error('The product is missing one or more required variant combinations.')
      }
      const payload = {
        name: form.name.trim(),
        brand: String(form.brand || 'ShopGenius').trim().slice(0, 80),
        categoryName: form.categoryName,
        description: form.description.slice(0, 3000),
        pricePaise: Math.round(Number(form.price) * 100),
        compareAtPaise: form.compareAt ? Math.round(Number(form.compareAt) * 100) : undefined,
        ...(editing && Number(form.stock) === originalStock ? {} : { stock: Number(form.stock) }),
        images: form.images,
        active: form.active,
        specifications,
        variants,
        colorImages,
        connectivityImages: form.connectivityImages || {},
        sizeImages: form.sizeImages || {},
        capacityImages: form.capacityImages || {},
        frameColorImages: form.frameColorImages || {},
        lensColorImages: form.lensColorImages || {},
        noiseCancellationImages: form.noiseCancellationImages || {},
        strapTypeImages: form.strapTypeImages || {},
      }

      const result = editing
        ? await api(`/products/${editing}`, { method: 'PUT', body: jsonBody(payload) })
        : await api('/products', { method: 'POST', body: jsonBody(payload) })
      const productId = result.product?._id
      if (!productId) throw new Error('The backend did not return the saved product ID.')
      const { product: persisted } = await api(`/products/${productId}`)
      verifySavedProduct(payload, persisted)

      if (payload.stock !== undefined) {
        const { items } = await api('/admin/inventory')
        const inventory = (items || []).find((item) => String(item.product?._id) === String(productId))
        if (!inventory || Number(inventory.quantity) !== payload.stock) {
          throw new Error('The backend did not persist the product inventory quantity.')
        }
      }

      setEditing(null)
      setForm(emptyProduct)
      setVariantAttributes([])
      setVariantRows([])
      setOriginalStock(null)
      await load()
      setNotice('Product saved and verified.')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }
  function beginEdit(product){
    setEditing(product._id)
    setOriginalStock(Number(product.stock || 0))
    const attrMap=new Map()
    ;(product.variants||[]).forEach((variant)=>{
      Object.entries(variant.attributes||{}).forEach(([rawKey,rawValue])=>{
        const key=String(rawKey||'').trim()
        const value=String(rawValue||'').trim()
        if(!key||!value)return
        const normalizedKey=key.toLowerCase()
        if(!attrMap.has(normalizedKey))attrMap.set(normalizedKey,{name:key,values:new Map()})
        const attr=attrMap.get(normalizedKey)
        if(!attr.values.has(value.toLowerCase()))attr.values.set(value.toLowerCase(),value)
      })
    })
    const attrs=[...attrMap.values()].map((attr)=>({name:attr.name,valuesText:[...attr.values.values()].join(', ')}))
    setVariantAttributes(attrs)
    setVariantRows(applyVariantSkus(product.name,(product.variants||[]).map((variant)=>({_id:variant._id,name:variant.name||'',attributes:variant.attributes||{},sku:variant.sku,price:variant.pricePaise!=null?String(variant.pricePaise/100):'',compareAt:variant.compareAtPaise!=null?String(variant.compareAtPaise/100):'',stock:String(variant.stock??0),images:variant.images||[],active:variant.active!==false})),product.variants||[]))
    setForm({name:product.name,brand:product.brand||'',categoryName:product.categoryName,description:product.description||'',price:String(product.pricePaise/100),compareAt:product.compareAtPaise?String(product.compareAtPaise/100):'',stock:String(product.stock||0),images:product.images||[],active:product.active,specificationsText:JSON.stringify(product.specifications||{},null,2),colorImages:product.colorImages&&typeof product.colorImages==='object'?product.colorImages:{},connectivityImages:product.connectivityImages&&typeof product.connectivityImages==='object'?product.connectivityImages:{},sizeImages:product.sizeImages&&typeof product.sizeImages==='object'?product.sizeImages:{},capacityImages:product.capacityImages&&typeof product.capacityImages==='object'?product.capacityImages:{},frameColorImages:product.frameColorImages&&typeof product.frameColorImages==='object'?product.frameColorImages:{},lensColorImages:product.lensColorImages&&typeof product.lensColorImages==='object'?product.lensColorImages:{},noiseCancellationImages:product.noiseCancellationImages&&typeof product.noiseCancellationImages==='object'?product.noiseCancellationImages:{},strapTypeImages:product.strapTypeImages&&typeof product.strapTypeImages==='object'?product.strapTypeImages:{}})
  }
  function generateVariantRows() {
    const attrs = variantAttributes
      .filter((attr) => attr.name.trim() && attr.valuesText.trim())
      .map((attr) => ({ name: attr.name.trim(), values: parseValues(attr.valuesText) }))
    const names = attrs.map((attr) => attr.name.toLowerCase())
    if (new Set(names).size !== names.length) {
      setError('Each variant attribute must have a unique name.')
      return
    }
    if (!attrs.length) {
      setVariantRows([])
      return
    }

    const existing = new Map()
    for (const row of variantRows) {
      const signature = variantSignature(row.attributes)
      if (signature && existing.has(signature)) {
        setError('Existing variants contain duplicate attribute combinations. Review inventory before resolving them.')
        return
      }
      if (signature) existing.set(signature, row)
    }
    const combinations = generateVariantCombinations(attrs)
    const rows = mergeVariantCombinations(combinations, variantRows).map((row) => {
      if (row.stock !== undefined) return row
      return { ...row, sku: generateSku(form.name, row.attributes, attrs.map((attr) => attr.name)), price: form.price, compareAt: form.compareAt, stock: '0', images: [], active: true }
    })
    const normalizedRows = applyVariantSkus(form.name, rows, variantRows)
    setError('')
    setVariantRows(normalizedRows)
  }
  async function deleteProduct(product){if(!window.confirm(`Archive “${product.name}”?`))return;try{await api(`/products/${product._id}`,{method:'DELETE'});await load()}catch(e){setError(e.message)}}
  async function uploadToCloudinary(file){const body=new FormData();body.append('image',file);const result=await api('/admin/uploads',{method:'POST',body});if(!result?.url)throw new Error('The upload did not return an image URL.');return result.url}
  async function reuseOrUpload(file){const signature=await imageSignature(file);const cached=uploadedImageRefs.current.get(signature);if(cached)return cached;const upload=uploadToCloudinary(file);uploadedImageRefs.current.set(signature,upload);try{const url=await upload;uploadedImageRefs.current.set(signature,url);return url}catch(error){uploadedImageRefs.current.delete(signature);throw error}}
  async function uploadImage(file){if(!file)return;if(!isSupportedImage(file)){setError('Choose a JPEG, PNG, WebP or AVIF image under 5 MB.');return}setBusy(true);setError('');try{const url=await reuseOrUpload(file);setForm((old)=>({...old,images:[...new Set([...old.images,url])].slice(0,8)}))}catch(e){setError(e.message)}finally{setBusy(false)}}
  async function uploadMappedImage(file,mappingKey,value){if(!file)return;if(!isSupportedImage(file)){setError('Choose a JPEG, PNG, WebP or AVIF image under 5 MB.');return}setBusy(true);setError('');setNotice('');try{const url=await reuseOrUpload(file);setForm((old)=>{const next={...(old[mappingKey]||{})};Object.keys(next).forEach((key)=>{if(String(key).trim().toLowerCase()===String(value).trim().toLowerCase())delete next[key]});next[value]=url;return {...old,[mappingKey]:next}});setNotice(`${value} image ready. Save the product to keep it.`)}catch(e){setError(`Could not upload the ${value} image: ${e.message}`)}finally{setBusy(false)}}
  function removeMappedImage(mappingKey,value){setForm((old)=>{const next={...(old[mappingKey]||{})};Object.keys(next).forEach((key)=>{if(String(key).trim().toLowerCase()===String(value).trim().toLowerCase())delete next[key]});return {...old,[mappingKey]:next}})}
  async function addCategory(e){e.preventDefault();try{await api('/admin/categories',{method:'POST',body:jsonBody({name:categoryName})});setCategoryName('');await load()}catch(e){setError(e.message)}}
  async function removeCategory(category){if(!window.confirm(`Delete category “${category.name}”?`))return;try{await api(`/admin/categories/${category._id}`,{method:'DELETE'});await load()}catch(e){setError(e.message)}}
  async function setStatus(order,status){try{await api(`/orders/${order._id}/status`,{method:'PUT',body:jsonBody({status})});await load()}catch(e){setError(e.message)}}
  async function changeStock(row,quantity){try{await api(`/admin/inventory/${row.product._id}`,{method:'PUT',body:jsonBody({quantity:Number(quantity),lowStockAt:row.lowStockAt})});await load()}catch(e){setError(e.message)}}
  async function signOut(){await logout();window.location.assign('/login')}
  const attributeImageEditors=buildAttributeImageEditors(variantAttributes)
  return <div className="admin-shell"><aside className="admin-sidebar"><div className="admin-brand"><span className="brand-mark">✦</span> ShopGenius <span className="admin-pill">ADMIN</span></div><div className="admin-label">STORE MANAGEMENT</div>{nav.map(([id,label,Icon])=><button key={id} className={`admin-link ${section===id?'active':''}`} onClick={()=>{setSection(id);setEditing(null)}}><Icon size={16}/>{label}</button>)}<div className="admin-bottom"><span className="avatar">{user?.name?.[0]?.toUpperCase()||'A'}</span><span>{user?.name}<small>Administrator</small></span><button className="admin-logout" onClick={signOut} title="Sign out"><LogOut size={15}/></button></div></aside><main className="admin-main"><header className="admin-top"><div><p className="eyebrow">SHOPGENIUS AI · LIVE STORE</p><h1>{nav.find(([id])=>id===section)?.[1]||'Overview'} <span>✦</span></h1></div><div className="admin-top-actions"><ThemeToggle /><button className="admin-back" onClick={onBack}>← Back to storefront</button></div></header>{error&&<div className="admin-error" role="alert">{error}</div>}{notice&&<div className="admin-notice">{notice}</div>}{loading&&<LoadingState message={loadingMessage}/>}
    {section==='overview'&&<>{dashboard?<><section className="metric-grid">{[['Gross revenue',money(dashboard.revenuePaise/100)],['Orders',dashboard.orders],['Active products',dashboard.products],['Customers',dashboard.customers]].map(([label,value])=><article className="metric-card" key={label}><div>{label}</div><strong>{value}</strong><small>Actual database totals</small></article>)}</section><section className="panel inventory-panel"><div className="panel-head"><div><h2>Sales by month</h2><p>Captured paid orders · INR</p></div></div><div className="admin-sales-list">{analytics.length?analytics.map((row)=><div key={row._id}><span>{row._id}</span><b>{money(row.revenuePaise/100)}</b><small>{row.orders} orders</small></div>):<p>No paid orders recorded yet.</p>}</div></section><section className="panel inventory-panel"><div className="panel-head"><div><h2>Inventory alerts</h2><p>Live inventory from the catalogue</p></div><button className="select-btn" onClick={()=>setSection('inventory')}>Manage stock →</button></div>{dashboard.inventory?.filter((item)=>item.quantity-item.reserved<=item.lowStockAt).length?dashboard.inventory.filter((item)=>item.quantity-item.reserved<=item.lowStockAt).map((item)=><div className="admin-alert-row" key={item._id}><span>{item.product?.name||'Archived item'}</span><b>{item.quantity-item.reserved} left</b></div>):<p className="admin-empty-inline">All active products are above their low stock thresholds.</p>}</section></>:<p className="admin-empty-inline">Loading store data…</p>}</>}
    {section==='products'&&<section className="panel admin-crud"><div className="panel-head"><div><h2>Product catalogue</h2><p>Manage live products, INR prices and images</p></div><button className="admin-primary" onClick={()=>{setEditing(null);setForm(emptyProduct);setVariantAttributes([]);setVariantRows([])}}><Plus size={14}/> Add product</button></div><div className="admin-product-layout"><div className="admin-product-list">{products.map((product)=><article className="admin-product-row" key={product._id}><div className="admin-product-image">{product.images?.[0]?<img src={product.images[0]} alt=""/>:<span>✦</span>}</div><div><b>{product.name}</b><small>{product.categoryName} · {money(product.pricePaise/100)} · {product.stock} in stock</small></div><button onClick={()=>beginEdit(product)}>Edit</button><button className="danger-icon" onClick={()=>deleteProduct(product)} aria-label={`Archive ${product.name}`}><Trash2 size={15}/></button></article>)}{!products.length&&<p className="admin-empty-inline">No live products found.</p>}</div><form className="admin-product-form" onSubmit={submitProduct}><div className="admin-form-head"><b>{editing?'Edit product':'New product'}</b>{editing&&<button type="button" onClick={()=>{setEditing(null);setForm(emptyProduct);setVariantAttributes([]);setVariantRows([])}}><X size={15}/></button>}</div><label>Product name<input required maxLength="120" value={form.name} onChange={(e)=>setForm({...form,name:e.target.value})}/></label><div className="admin-form-two"><label>Brand<input value={form.brand} onChange={(e)=>setForm({...form,brand:e.target.value})}/></label><label>Category<select required value={form.categoryName} onChange={(e)=>{const next=e.target.value;setForm({...form,categoryName:next});if(!variantRows.length){const template=variantTemplateForCategory(next,form.name);setVariantAttributes(template.map((item)=>({name:item.name,valuesText:item.values.join(', ')})));setVariantRows([])}}}><option value="">Choose…</option>{categories.map((c)=><option key={c._id}>{c.name}</option>)}</select></label></div><label>Description<button type="button" className="admin-primary" style={{justifySelf:'start',width:'auto',padding:'6px 10px',fontSize:'12px',marginBottom:'6px'}} onClick={generateDescription} disabled={busy}>{busy?'Generating…':'Generate with AI'}</button><textarea rows="4" value={form.description} onChange={(e)=>setForm({...form,description:e.target.value})}/></label><div className="admin-form-two"><label>Price (₹)<input type="number" required min="0" step="0.01" value={form.price} onChange={(e)=>setForm({...form,price:e.target.value})}/></label><label>Compare at (₹)<input type="number" min="0" step="0.01" value={form.compareAt} onChange={(e)=>setForm({...form,compareAt:e.target.value})}/></label></div><label>Stock quantity<input type="number" min="0" step="1" value={form.stock} onChange={(e)=>setForm({...form,stock:e.target.value})}/></label><label className="image-drop"><ImagePlus size={18}/> Add product images <small>JPEG, PNG, WebP, AVIF · up to 5 MB each</small><input type="file" accept="image/jpeg,image/png,image/webp,image/avif" onChange={(e)=>uploadImage(e.target.files?.[0])}/></label><div className="image-preview-list">{form.images.map((url,index)=><span key={url}><img src={url} alt={`Product image ${index+1}`}/><button type="button" onClick={()=>setForm({...form,images:form.images.filter((_,i)=>i!==index)})}>×</button></span>)}</div><label>Specifications (JSON)<textarea rows="4" value={form.specificationsText} onChange={(e)=>setForm({...form,specificationsText:e.target.value})}/></label>
<div className="variant-editor">
  <div className="variant-editor-head">
    <b>Variants</b>
    <button type="button" className="select-btn" onClick={()=>setVariantAttributes((old)=>[...old,{name:'',valuesText:''}])}>Add attribute</button>
    <button type="button" className="select-btn" onClick={generateVariantRows}>Generate combinations</button>
  </div>
  {variantAttributes.map((attr,index)=>(<div className="variant-attr-row" key={index}><input placeholder="Attribute name" value={attr.name} onChange={(e)=>setVariantAttributes((old)=>old.map((item,i)=>i===index?{...item,name:e.target.value}:item))}/><input placeholder="Values, comma separated" value={attr.valuesText} onChange={(e)=>setVariantAttributes((old)=>old.map((item,i)=>i===index?{...item,valuesText:e.target.value}:item))}/><button type="button" onClick={()=>setVariantAttributes((old)=>old.filter((_,i)=>i!==index))}>Remove</button></div>))}
  {variantRows.length>0 && <div className="variant-rows">{variantRows.map((row,index)=>{const colorUrl=findMappedImage(form.colorImages||{},selectedColorValue(row.attributes));const preview=colorUrl||row.images?.[0];return (<div className="variant-row" key={index}><div className="variant-row-attrs">{Object.entries(row.attributes).map(([key,value])=><span key={key}>{key}: {value}</span>)}</div><input placeholder="SKU" value={row.sku} readOnly title="SKU is generated automatically from the product name and attributes"/><input placeholder="Price" value={row.price} onChange={(e)=>setVariantRows((old)=>old.map((item,i)=>i===index?{...item,price:e.target.value}:item))}/><input placeholder="Stock" value={row.stock} onChange={(e)=>setVariantRows((old)=>old.map((item,i)=>i===index?{...item,stock:e.target.value}:item))}/><label className="variant-active"><input type="checkbox" checked={row.active} onChange={(e)=>setVariantRows((old)=>old.map((item,i)=>i===index?{...item,active:e.target.checked}:item))}/> Active</label><div className="variant-image-cell">{preview?<img src={preview} alt="" />:<span className="admin-empty-inline">No image</span>}<small>{colorUrl?'From color image':'Variant image'}</small></div></div>)})}</div>}
</div>{attributeImageEditors.map((editor)=>(<AttributeImageEditor key={`${editor.field}-${editor.name}`} title={`${editor.name} images`} values={editor.values} mapping={form[editor.field]} busy={busy} upload={(file,value)=>uploadMappedImage(file,editor.field,value)} remove={(value)=>removeMappedImage(editor.field,value)}/>))}
<button className="admin-primary save-product" disabled={busy}><Save size={14}/>{busy?'Saving…':'Save product'}</button></form></div></section>}
    {section==='categories'&&<section className="panel admin-crud"><div className="panel-head"><div><h2>Categories</h2><p>Organize the storefront catalogue</p></div></div><form className="admin-category-form" onSubmit={addCategory}><input required minLength="2" maxLength="60" value={categoryName} onChange={(e)=>setCategoryName(e.target.value)} placeholder="New category name"/><button className="admin-primary"><Plus size={14}/> Add category</button></form>{categories.map((category)=><div className="admin-simple-row" key={category._id}><span><b>{category.name}</b><small>/{category.slug}</small></span><button className="danger-icon" onClick={()=>removeCategory(category)} aria-label={`Delete ${category.name}`}><Trash2 size={15}/></button></div>)}</section>}
    {section==='inventory'&&<section className="panel admin-crud"><div className="panel-head"><div><h2>Inventory</h2><p>Adjust available stock</p></div></div><div className="admin-table"><div className="table-row table-heading"><span>PRODUCT</span><span>AVAILABLE</span><span>LOW STOCK AT</span><span>UPDATE STOCK</span></div>{inventory.map((row)=><div className={`table-row ${row.quantity-row.reserved<=row.lowStockAt?'low-stock':''}`} key={row._id}><span>{row.product?.name||'Archived item'}</span><span>{row.quantity-row.reserved}</span><span>{row.lowStockAt}</span><span><input aria-label={`Stock for ${row.product?.name}`} type="number" min="0" defaultValue={row.quantity} onBlur={(e)=>Number(e.target.value)!==row.quantity&&changeStock(row,e.target.value)}/></span></div>)}</div></section>}
    {section==='orders'&&<section className="panel admin-crud"><div className="panel-head"><div><h2>Customer orders</h2><p>Review and update fulfillment status</p></div></div>{orders.map((order)=><article className="admin-order-row" key={order._id}><div><b>#{order._id.slice(-8).toUpperCase()} · {order.user?.name||'Customer'}</b><small>{new Date(order.createdAt).toLocaleDateString('en-IN')} · {order.items.length} line items · {money(order.totalPaise/100)}</small></div><span className={`order-status status-${order.status}`}>{order.status}</span><select aria-label="Update order status" value={order.status} onChange={(e)=>setStatus(order,e.target.value)}>{['pending','confirmed','processing','shipped','delivered','cancelled'].map((s)=><option key={s}>{s}</option>)}</select></article>)}{!orders.length&&<p className="admin-empty-inline">No orders yet.</p>}</section>}
    {section==='customers'&&<section className="panel admin-crud"><div className="panel-head"><div><h2>Customers</h2><p>Registered customer accounts</p></div></div><div className="admin-table"><div className="table-row table-heading"><span>NAME</span><span>EMAIL</span><span>JOINED</span><span>ROLE</span></div>{customers.map((customer)=><div className="table-row" key={customer._id}><span>{customer.name}</span><span>{customer.email}</span><span>{new Date(customer.createdAt).toLocaleDateString('en-IN')}</span><span className="role-badge">Customer</span></div>)}</div>{!customers.length&&<p className="admin-empty-inline">No customer accounts yet.</p>}</section>}
    {section==='returns'&&<section className="admin-returns-dashboard">
  <div className="admin-returns-header"><div><h2>Returns & Refunds</h2><p>Review, approve and process customer return and replacement requests</p></div><select value={returnStatusFilter} onChange={(e)=>setReturnStatusFilter(e.target.value)} className="admin-returns-filter"><option value="">All statuses</option><option value="requested">Requested</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="pickup_scheduled">Pickup scheduled</option><option value="item_received">Item received</option><option value="refund_processing">Refund processing</option><option value="refunded">Refunded</option><option value="replacement_dispatched">Replacement dispatched</option><option value="completed">Completed</option></select></div>
  <div className="admin-returns-stats">{[['Total requests',returns.length],['Awaiting approval',returns.filter(r=>r.status==='requested').length],['In progress',returns.filter(r=>['approved','pickup_scheduled','item_received','refund_processing','replacement_dispatched'].includes(r.status)).length],['Completed',returns.filter(r=>r.status==='completed'||r.status==='refunded'||r.status==='rejected').length]].map(([label,value])=><div className="admin-return-stat" key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
  {!returns.length&&<p className="admin-empty-inline">No return requests found.</p>}
  <div className="admin-returns-grid">{returns.map((request)=><article className="admin-return-card" key={request._id}>
    <div className="admin-return-card-head"><div><b>{request.user?.name||'Customer'}</b><small>{request.user?.email}</small></div><span className={`return-status-badge status-${request.status}`}>{request.status.replace(/_/g,' ')}</span></div>
    <div className="admin-return-card-body">
      <div className="admin-return-line"><span>Order</span><b>#{String(request.order?._id||request.order).slice(-8).toUpperCase()}</b></div>
      <div className="admin-return-line"><span>Request ID</span><b>{String(request._id).slice(-8).toUpperCase()}</b></div>
      <div className="admin-return-line"><span>Type</span><b>{request.type}</b></div>
      <div className="admin-return-line"><span>Reason</span><b>{request.reason}</b></div>
      <div className="admin-return-line"><span>Amount</span><b>{money((request.order?.totalPaise||request.refundAmountPaise||0)/100)}</b></div>
      <div className="admin-return-line"><span>Created</span><b>{new Date(request.createdAt).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</b></div>
      {request.description&&<p className="admin-return-description">{request.description}</p>}
      {request.images?.length>0&&<div className="image-preview-list">{request.images.map((url)=>(<span key={url}><img src={url} alt="Return evidence"/></span>))}</div>}
    </div>
    <div className="admin-return-timeline">{['requested','approved','pickup_scheduled','item_received','refund_processing','refunded','completed'].map((step,index)=>{const current=['requested','approved','pickup_scheduled','item_received','refund_processing','refunded','completed'].indexOf(request.status);const done=index<=current;return <span key={step} className={`timeline-dot ${done?'done':''} ${index===current?'current':''}`}>{step.replace(/_/g,' ')}</span>})}</div>
    <div className="admin-return-actions">
      <button className="admin-primary" onClick={()=>setSelectedReturn(request)}>View details</button>
      {request.status==='requested'&&<button className="admin-primary" onClick={async()=>{await api(`/admin/returns/${request._id}`,{method:'PUT',body:jsonBody({status:'approved'})});const data=await api(`/admin/returns${returnStatusFilter?`?status=${returnStatusFilter}`:''}`);setReturns(data.requests||[])}}>Approve</button>}
      {request.status==='requested'&&<button onClick={async()=>{const rejectionReason=window.prompt('Rejection reason')||'';if(!rejectionReason)return;if(!window.confirm('Reject this return request?'))return;await api(`/admin/returns/${request._id}`,{method:'PUT',body:jsonBody({status:'rejected',rejectionReason})});const data=await api(`/admin/returns${returnStatusFilter?`?status=${returnStatusFilter}`:''}`);setReturns(data.requests||[])}}>Reject</button>}
      {request.status==='approved'&&<button onClick={async()=>{await api(`/admin/returns/${request._id}`,{method:'PUT',body:jsonBody({status:'pickup_scheduled'})});const data=await api(`/admin/returns${returnStatusFilter?`?status=${returnStatusFilter}`:''}`);setReturns(data.requests||[])}}>Schedule pickup</button>}
      {request.status==='pickup_scheduled'&&<button onClick={async()=>{await api(`/admin/returns/${request._id}`,{method:'PUT',body:jsonBody({status:'item_received'})});const data=await api(`/admin/returns${returnStatusFilter?`?status=${returnStatusFilter}`:''}`);setReturns(data.requests||[])}}>Mark item received</button>}
      {request.status==='item_received'&&<button onClick={async()=>{if(!window.confirm('Process the refund for this request?'))return;const isCodPaid=request.order?.paymentMethod==='cod'&&request.order?.paymentStatus==='paid';let refundReference='';if(isCodPaid){refundReference=window.prompt('Enter the COD refund reference or transaction ID')||'';if(!refundReference)return}await api(`/admin/returns/${request._id}`,{method:'PUT',body:jsonBody({status:'refund_processing',refundReference})});const data=await api(`/admin/returns${returnStatusFilter?`?status=${returnStatusFilter}`:''}`);setReturns(data.requests||[])}}>Process refund</button>}
      {request.status==='item_received'&&request.type==='replacement'&&<button onClick={async()=>{await api(`/admin/returns/${request._id}`,{method:'PUT',body:jsonBody({status:'replacement_dispatched'})});const data=await api(`/admin/returns${returnStatusFilter?`?status=${returnStatusFilter}`:''}`);setReturns(data.requests||[])}}>Dispatch replacement</button>}
      {(request.status==='refunded'||(request.status==='item_received'&&request.order?.paymentMethod==='cod'&&request.order?.paymentStatus!=='paid')||request.status==='replacement_dispatched')&&<button onClick={async()=>{if(!window.confirm('Mark this request as completed?'))return;await api(`/admin/returns/${request._id}`,{method:'PUT',body:jsonBody({status:'completed'})});const data=await api(`/admin/returns${returnStatusFilter?`?status=${returnStatusFilter}`:''}`);setReturns(data.requests||[])}}>Complete</button>}
    </div>
  </article>)}</div>
  {selectedReturn&&<div className="overlay admin-return-overlay" onClick={()=>setSelectedReturn(null)}><div className="admin-return-detail-panel" onClick={(e)=>e.stopPropagation()}>
    <div className="admin-return-detail-header"><h3>Return details</h3><button className="modal-close" onClick={()=>setSelectedReturn(null)}><X size={19}/></button></div>
    <div className="admin-return-detail-body">
      <section className="admin-return-detail-section"><h4>Customer</h4><p><b>Name:</b> {selectedReturn.user?.name||'Customer'}</p><p><b>Email:</b> {selectedReturn.user?.email}</p><p><b>Request ID:</b> {String(selectedReturn._id).slice(-8).toUpperCase()}</p><p><b>Requested:</b> {new Date(selectedReturn.requestedAt||selectedReturn.createdAt).toLocaleString('en-IN')}</p></section>
      <section className="admin-return-detail-section"><h4>Order</h4><p><b>Order ID:</b> #{String(selectedReturn.order?._id||selectedReturn.order).slice(-8).toUpperCase()}</p><div className="admin-return-order-items">{(selectedReturn.order?.items||[]).map((item,index)=><div className="admin-return-order-item" key={item._id||index}><div className="admin-product-image">{item.product?.images?.[0]?<img src={item.product.images[0]} alt=""/>:<span>✦</span>}</div><div><b>{item.product?.name||item.name}</b><small>Qty {item.quantity} · {money((item.product?.pricePaise||item.pricePaise||0)/100)}</small></div></div>)}</div><p><b>Order amount:</b> {money((selectedReturn.order?.totalPaise||0)/100)}</p><p><b>Payment method:</b> {selectedReturn.order?.paymentMethod==='razorpay'?'Razorpay':'Cash on delivery'}</p><p><b>Payment status:</b> {selectedReturn.order?.paymentStatus}</p></section>
      <section className="admin-return-detail-section"><h4>Request</h4><p><b>Type:</b> {selectedReturn.type}</p><p><b>Reason:</b> {selectedReturn.reason}</p>{selectedReturn.description&&<p><b>Description:</b> {selectedReturn.description}</p>}<p><b>Status:</b> {selectedReturn.status.replace(/_/g,' ')}</p></section>
      <section className="admin-return-detail-section"><h4>Refund</h4><p><b>Refund amount:</b> {money((selectedReturn.refundAmountPaise||0)/100)}</p><p><b>Refund method:</b> {selectedReturn.order?.paymentMethod==='razorpay'?'Razorpay refund':(selectedReturn.order?.paymentStatus==='paid'?'Admin-managed COD refund':'No monetary refund (COD unpaid)')}</p><p><b>Refund status:</b> {selectedReturn.refundStatus}</p>{selectedReturn.providerRefundId&&<p><b>Provider refund ID:</b> {selectedReturn.providerRefundId}</p>}{selectedReturn.legacyIncomplete&&<p className="admin-error">Legacy record: processing history is incomplete.</p>}{selectedReturn.rejectionReason&&<p><b>Rejection reason:</b> {selectedReturn.rejectionReason}</p>}<p><b>Next valid action:</b> {selectedReturn.status==='requested'?'Approve or reject':selectedReturn.status==='approved'?'Schedule pickup':selectedReturn.status==='pickup_scheduled'?'Mark item received':selectedReturn.status==='item_received'?(selectedReturn.type==='replacement'?'Dispatch replacement':(selectedReturn.order?.paymentStatus==='paid'?'Process refund':'Complete')):selectedReturn.status==='refund_processing'?'Confirm refund':selectedReturn.status==='refunded'?'Complete':selectedReturn.status==='replacement_dispatched'?'Complete':'No further action'}</p>{selectedReturn.adminNotes&&<p><b>Admin notes:</b> {selectedReturn.adminNotes}</p>}</section>
      <section className="admin-return-detail-section"><h4>Processing timeline</h4>{(()=>{const events=[{status:'requested',at:selectedReturn.requestedAt||selectedReturn.createdAt},{status:'approved',at:selectedReturn.approvedAt},{status:'rejected',at:selectedReturn.rejectedAt},{status:'pickup scheduled',at:selectedReturn.pickupScheduledAt},{status:'item received',at:selectedReturn.itemReceivedAt},{status:'refunded',at:selectedReturn.refundedAt},{status:'completed',at:selectedReturn.completedAt}].filter((item)=>item.at);if(!events.length)return <p className="admin-empty-inline">Historical events are unavailable for this legacy record.</p>;return <div className="admin-return-timeline detailed">{events.map((entry,index)=><div className="timeline-row" key={`${entry.status}-${index}`}><span className={`timeline-dot ${index===events.length-1?'current':'done'}`}/>{entry.status}{entry.at?` · ${new Date(entry.at).toLocaleString('en-IN')}`:''}</div>)}</div>})()}</section>
      {selectedReturn.images?.length>0&&<section className="admin-return-detail-section"><h4>Supporting images</h4><div className="image-preview-list">{selectedReturn.images.map((url)=>(<span key={url}><img src={url} alt="Return evidence"/></span>))}</div></section>}
    </div>
  </div></div>}
</section>}
    {section==='reviews'&&<section className="panel admin-crud"><div className="panel-head"><div><h2>Customer reviews</h2><p>Moderate product reviews</p></div></div><div className="admin-table"><div className="table-row table-heading"><span>PRODUCT</span><span>CUSTOMER</span><span>RATING</span><span>STATUS</span><span>ACTION</span></div>{reviews.map((review)=><div className="table-row" key={review._id}><span>{review.product?.name||'Product'}</span><span>{review.user?.name||'Customer'}</span><span>{'★'.repeat(review.rating)}</span><span>{review.moderationStatus}</span><span><select value={review.moderationStatus} onChange={async(e)=>{await api(`/admin/reviews/${review._id}`,{method:'PUT',body:JSON.stringify({moderationStatus:e.target.value})});const data=await api('/admin/reviews');setReviews(data.reviews||[])}}><option value="approved">Approved</option><option value="pending">Pending</option><option value="hidden">Hidden</option></select></span></div>)}</div>{!reviews.length&&<p className="admin-empty-inline">No reviews yet.</p>}</section>}
    {section==='emails'&&<section className="panel admin-crud"><div className="panel-head"><div><h2>Email Notifications</h2><p>Notification delivery status</p></div></div>{emailStats&&<div className="admin-returns-stats"><div className="admin-return-stat"><span>Total</span><strong>{emailStats.total}</strong></div><div className="admin-return-stat"><span>Sent</span><strong>{emailStats.sent}</strong></div><div className="admin-return-stat"><span>Pending</span><strong>{emailStats.pending}</strong></div><div className="admin-return-stat"><span>Failed</span><strong>{emailStats.failed}</strong></div></div>}<div className="admin-table"><div className="table-row table-heading"><span>TEMPLATE</span><span>TO</span><span>STATUS</span><span>ACTION</span></div>{emailNotifications.map((item)=><div className="table-row" key={item._id}><span>{item.template}</span><span>{item.to}</span><span>{item.status}</span><span>{item.status==='failed'&&<button onClick={async()=>{await api(`/admin/emails/${item._id}/retry`,{method:'POST'});const data=await api('/admin/emails');setEmailStats(data.stats);setEmailNotifications(data.notifications||[])}}>Retry</button>}</span></div>)}</div>{!emailNotifications.length&&<p className="admin-empty-inline">No notifications yet.</p>}</section>}
</main></div>
}
