import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { API_BASE, api } from './apiConfig';

const GOVERNORATES = [
  'دمشق', 'ريف دمشق', 'حلب', 'حمص', 'حماة', 'اللاذقية', 'طرطوس',
  'إدلب', 'درعا', 'السويداء', 'القنيطرة', 'دير الزور', 'الرقة', 'الحسكة',
];
const PROPERTY_TYPES = ['شقة', 'منزل', 'فيلا', 'أرض', 'محل تجاري', 'مكتب', 'مزرعة', 'مستودع', 'أخرى'];
const INITIAL_FORM = {
  title: '', description: '', listing_type: 'للبيع', property_type: 'شقة',
  governorate: 'دمشق', city: '', neighborhood: '', latitude: '', longitude: '', price: '', currency: 'USD',
  area_sqm: '', bedrooms: '', bathrooms: '', floor_number: '', furnishing: '',
  is_negotiable: false,
};
const INITIAL_FILTERS = {
  q: '', listing_type: 'ALL', governorate: 'ALL', property_type: 'ALL',
  city: '', min_price: '', max_price: '', min_area: '', max_area: '',
  bedrooms: '', furnishing: 'ALL', currency: 'ALL', ordering: '-created_at',
};

const resolveMediaUrl = (url) => {
  if (!url) return '';
  if (/^(blob:|https?:\/\/|data:)/i.test(url)) return url;
  return `${API_BASE}${url.startsWith('/') ? '' : '/'}${url}`;
};

const getImages = (property) => (Array.isArray(property?.images) ? property.images : [])
  .map((item) => resolveMediaUrl(typeof item === 'string' ? item : item?.image?.url || item?.image || item?.url))
  .filter(Boolean);

const formatPrice = (price, currency = 'USD') => {
  if (price === null || price === undefined || price === '') return 'السعر عند التواصل';
  const amount = Number(price);
  if (!Number.isFinite(amount)) return `${price} ${currency === 'SYP' ? 'ل.س' : '$'}`;
  return `${new Intl.NumberFormat('ar-SY', { maximumFractionDigits: 0 }).format(amount)} ${currency === 'SYP' ? 'ل.س' : '$'}`;
};

const formatDate = (value) => {
  if (!value) return 'حديثاً';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'حديثاً';
  return new Intl.DateTimeFormat('ar-SY', { day: 'numeric', month: 'short', year: 'numeric' }).format(date);
};

const getOwnerId = (property) => property?.owner_id ?? property?.owner?.id ?? property?.owner ?? null;
const getOwnerName = (property) => property?.owner_name || property?.owner_full_name || 'المعلن';

const EmptyPropertyArt = () => (
  <div className="property-image-placeholder" aria-hidden="true">
    <svg viewBox="0 0 120 88" fill="none">
      <path d="M13 42 60 9l47 33v35H13V42Z" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="M45 77V49h30v28M27 46h15v14H27V46Zm51 0h15v14H78V46Z" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
      <path d="m7 43 53-37 53 37" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
    </svg>
    <span>لا تتوفر صور لهذا العقار حالياً</span>
  </div>
);

const PropertyCard = ({ property, isOwn, onOpen, onContact, onLike, liking }) => {
  const images = getImages(property);
  const [imageFailed, setImageFailed] = useState(false);
  const listingType = property.listing_type || 'للبيع';
  const location = [property.neighborhood, property.city, property.governorate].filter(Boolean).join('، ');
  const likeCount = Number(property.likes_count || 0);

  return (
    <article className="property-card">
      <button type="button" className="property-photo-button" onClick={() => onOpen(property)} aria-label={`عرض ${property.title}`}>
        {images.length > 0 && !imageFailed ? (
          <img
            src={images[0]}
            alt={property.title || 'صورة العقار'}
            className="property-photo"
            loading="lazy"
            onError={() => setImageFailed(true)}
          />
        ) : <EmptyPropertyArt />}
        <span className={`listing-badge ${listingType === 'للإيجار' ? 'badge-rent' : 'badge-sale'}`}>{listingType}</span>
        {property.is_negotiable && <span className="negotiable-badge">قابل للتفاوض</span>}
        {images.length > 1 && <span className="photo-count">▧ {images.length} صور</span>}
      </button>

      <div className="property-card-body">
        <div className="property-card-topline">
          <span className="property-kind">{property.property_type || 'عقار'}</span>
          <span className="property-date">{formatDate(property.created_at)}</span>
        </div>
        <button type="button" className="property-title" onClick={() => onOpen(property)}>{property.title || 'عقار بدون عنوان'}</button>
        <p className="property-location"><span>⌖</span>{location || 'الموقع غير محدد'}</p>
        <div className="property-facts">
          {property.area_sqm && <span>▱ {Number(property.area_sqm).toLocaleString('ar-SY')} م²</span>}
          {property.bedrooms !== null && property.bedrooms !== undefined && <span>▣ {property.bedrooms} غرف</span>}
          {property.bathrooms !== null && property.bathrooms !== undefined && <span>♧ {property.bathrooms} حمام</span>}
        </div>
        <div className="property-card-divider" />
        <div className="property-card-bottom">
          <div className="price-block">
            <strong>{formatPrice(property.price, property.currency)}</strong>
            <small>{listingType === 'للإيجار' ? 'قيمة الإيجار المعروضة' : 'السعر المطلوب'}</small>
          </div>
          <div className="property-card-actions">
            <button type="button" className={`like-button ${property.is_liked ? 'liked' : ''}`} onClick={() => onLike(property)} disabled={liking} aria-label="إضافة إلى المفضلة" title="إضافة إلى المفضلة">
              {property.is_liked ? '♥' : '♡'}<span>{likeCount}</span>
            </button>
            <button type="button" className="card-details-button" onClick={() => onOpen(property)}>التفاصيل <span>←</span></button>
          </div>
        </div>
        <div className="property-owner-line">
          <span className="owner-avatar">{getOwnerName(property).slice(0, 1)}</span>
          <span className="owner-name">{getOwnerName(property)}</span>
          {property.owner_is_verified && <span className="verified-mark" title="معلن موثّق">✓ موثّق</span>}
          {isOwn ? <span className="own-listing-label">إعلانك</span> : (
            <button type="button" className="owner-contact-link" onClick={() => onContact(property)}>مراسلة</button>
          )}
        </div>
      </div>
    </article>
  );
};

const Field = ({ label, children, className = '' }) => (
  <label className={`form-field ${className}`}>
    <span>{label}</span>
    {children}
  </label>
);

const PropertyDetailsModal = ({ property, onClose, onContact, onLike, liking }) => {
  const images = getImages(property);
  const [activeImage, setActiveImage] = useState(0);
  const [copied, setCopied] = useState(false);
  const [failedImages, setFailedImages] = useState([]);
  const [reportMessage, setReportMessage] = useState('');
  const location = [property.neighborhood, property.city, property.governorate].filter(Boolean).join('، ');

  useEffect(() => {
    setActiveImage(0);
    const handleEscape = (event) => { if (event.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [property.id, onClose]);

  useEffect(() => {
    const oldTitle = document.title;
    document.title = `${property.title} | عقارهب - عقارات سوريا`;
    let description = document.querySelector('meta[name=\"description\"]');
    if (!description) { description = document.createElement('meta'); description.name = 'description'; document.head.appendChild(description); }
    const oldDescription = description.content; description.content = `${property.title} - ${location} - ${property.listing_type || 'عقار'} على منصة عقارهب.`;
    let canonical = document.querySelector('link[rel=\"canonical\"]');
    if (!canonical) { canonical = document.createElement('link'); canonical.rel = 'canonical'; document.head.appendChild(canonical); }
    const oldCanonical = canonical.href; canonical.href = `${window.location.origin}/property/${property.id}`;
    const structured = document.createElement('script'); structured.type = 'application/ld+json'; structured.dataset.akarhub = 'property';
    structured.textContent = JSON.stringify({ '@context':'https://schema.org', '@type':'RealEstateListing', name:property.title, description:description.content, url:canonical.href, datePosted:property.created_at, offers:{'@type':'Offer',price:property.price,priceCurrency:property.currency || 'USD',availability:'https://schema.org/InStock'}, address:{'@type':'PostalAddress',addressCountry:'SY',addressRegion:property.governorate,addressLocality:property.city,streetAddress:property.neighborhood} });
    document.head.querySelectorAll('script[data-akarhub=\"property\"]').forEach(node=>node.remove()); document.head.appendChild(structured);
    return () => { document.title = oldTitle; description.content = oldDescription; canonical.href = oldCanonical; structured.remove(); };
  }, [property.id, property.title, location]);

  const reportProperty = async () => {
    const reason = window.prompt('سبب البلاغ: اكتب FAKE للإعلان الوهمي أو DUPLICATE للمكرر أو WRONG_PRICE للسعر المضلل أو OTHER لسبب آخر.');
    if (!reason) return;
    try { await api.post(`/api/properties/${property.id}/report/`, { reason: reason.trim().toUpperCase() }); setReportMessage('تم استلام بلاغك وسيتم مراجعته.'); }
    catch (error) { setReportMessage(error.response?.data?.detail || 'تعذر إرسال البلاغ. يرجى تسجيل الدخول أولاً.'); }
  };

  const shareProperty = async () => {
    const url = `${window.location.origin}/property/${property.id}`;
    try {
      if (navigator.share) await navigator.share({ title: property.title, text: 'شاهد هذا العقار على عقارهب', url });
      else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1800);
      }
    } catch (error) {
      if (error?.name !== 'AbortError') console.error('تعذر مشاركة العقار:', error);
    }
  };

  const featureItems = [
    ['المساحة', property.area_sqm ? `${Number(property.area_sqm).toLocaleString('ar-SY')} م²` : 'غير محددة'],
    ['غرف النوم', property.bedrooms ?? 'غير محدد'],
    ['الحمامات', property.bathrooms ?? 'غير محدد'],
    ['الطابق', property.floor_number || 'غير محدد'],
    ['الفرش', property.furnishing || 'غير محدد'],
    ['نوع العقار', property.property_type || 'غير محدد'],
  ];

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="property-detail-modal" role="dialog" aria-modal="true" aria-label="تفاصيل العقار">
        <button type="button" className="modal-close" onClick={onClose} aria-label="إغلاق">×</button>
        <div className="detail-layout">
          <div className="detail-gallery">
            <div className="detail-main-photo">
              {images.length > 0 && !failedImages.includes(activeImage) ? (
                <img src={images[activeImage]} alt={property.title} onError={() => setFailedImages((prev) => [...prev, activeImage])} />
              ) : <EmptyPropertyArt />}
              {images.length > 1 && (
                <>
                  <button type="button" className="gallery-arrow gallery-next" onClick={() => setActiveImage((prev) => (prev + 1) % images.length)}>‹</button>
                  <button type="button" className="gallery-arrow gallery-prev" onClick={() => setActiveImage((prev) => (prev - 1 + images.length) % images.length)}>›</button>
                  <span className="gallery-counter">{activeImage + 1} / {images.length}</span>
                </>
              )}
            </div>
            {images.length > 1 && <div className="detail-thumbnails">{images.map((image, index) => (
              <button type="button" key={`${image}-${index}`} className={activeImage === index ? 'thumbnail active' : 'thumbnail'} onClick={() => setActiveImage(index)}>
                <img src={image} alt={`صورة ${index + 1}`} />
              </button>
            ))}</div>}
          </div>
          <div className="detail-content">
            <div className="detail-labels">
              <span className={`listing-badge ${property.listing_type === 'للإيجار' ? 'badge-rent' : 'badge-sale'}`}>{property.listing_type || 'للبيع'}</span>
              <span className="property-kind">{property.property_type || 'عقار'}</span>
            </div>
            <h2>{property.title}</h2>
            <p className="property-location detail-location"><span>⌖</span>{location || 'الموقع غير محدد'}</p>
            <div className="detail-price">{formatPrice(property.price, property.currency)} {property.is_negotiable && <small>قابل للتفاوض</small>}</div>
            <div className="detail-facts-grid">{featureItems.map(([label, value]) => (
              <div className="detail-fact" key={label}><span>{label}</span><strong>{value}</strong></div>
            ))}</div>
            {property.latitude && property.longitude && <div className="property-map-preview"><h3>موقع العقار التقريبي</h3><iframe title="خريطة موقع العقار" loading="lazy" src={`https://www.openstreetmap.org/export/embed.html?bbox=${Number(property.longitude)-0.01}%2C${Number(property.latitude)-0.01}%2C${Number(property.longitude)+0.01}%2C${Number(property.latitude)+0.01}&layer=mapnik&marker=${property.latitude}%2C${property.longitude}`} /><a target="_blank" rel="noreferrer" href={`https://www.openstreetmap.org/?mlat=${property.latitude}&mlon=${property.longitude}#map=16/${property.latitude}/${property.longitude}`}>فتح الخريطة بحجم أكبر</a></div>}
            <div className="detail-description">
              <h3>وصف العقار</h3>
              <p>{property.description?.trim() || 'لم يضف المعلن وصفاً لهذا العقار بعد.'}</p>
            </div>
            <div className="seller-card">
              <span className="seller-avatar">{getOwnerName(property).slice(0, 1)}</span>
              <div><strong>{getOwnerName(property)}</strong><small>{property.owner_is_verified ? 'معلن موثّق لدى المنصة' : 'معلن على عقارهب'}</small></div>
              {property.owner_is_verified && <span className="verified-mark">✓ موثّق</span>}
            </div>
            <div className="detail-actions">
              <button type="button" className="primary-action" onClick={() => onContact(property)}>مراسلة المعلن <span>↗</span></button>
              <button type="button" className={`secondary-action ${property.is_liked ? 'liked' : ''}`} onClick={() => onLike(property)} disabled={liking}>{property.is_liked ? '♥ محفوظ' : '♡ حفظ'}</button>
              <button type="button" className="secondary-action share-action" onClick={shareProperty}>{copied ? 'تم النسخ ✓' : 'مشاركة ↗'}</button>
              <button type="button" className="secondary-action" onClick={reportProperty}>إبلاغ عن الإعلان</button>
            </div>
            {reportMessage && <p className="detail-published" role="status">{reportMessage}</p>}
            <p className="detail-published">تاريخ النشر: {formatDate(property.created_at)} · رقم الإعلان #{property.id}</p>
          </div>
        </div>
      </section>
    </div>
  );
};

const Dashboard = ({
  properties = [],
  darkMode,
  currentUserId,
  isAuthenticated,
  onAuthRequired,
  onContactOwner,
  onPropertyCreated,
}) => {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [listings, setListings] = useState(properties);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [nextUrl, setNextUrl] = useState(null);
  const [totalCount, setTotalCount] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [selectedImages, setSelectedImages] = useState([]);
  const [imagePreviews, setImagePreviews] = useState([]);
  const [creating, setCreating] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [selectedProperty, setSelectedProperty] = useState(null);
  const [likingId, setLikingId] = useState(null);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [layoutMode, setLayoutMode] = useState('grid');
  const requestNumber = useRef(0);
  const previewsRef = useRef([]);

  useEffect(() => {
    setListings(properties);
  }, [properties]);

  useEffect(() => {
    if (!isAuthenticated) {
      setShowFavoritesOnly(false);
      setShowCreateForm(false);
      setListings((current) => current.map((item) => ({ ...item, is_liked: false })));
    }
  }, [isAuthenticated]);

  const filtersQuery = useMemo(() => {
    const params = new URLSearchParams({ page: '1', page_size: '12' });
    if (showFavoritesOnly) params.set('favorites', '1');
    Object.entries(filters).forEach(([key, value]) => {
      if (value === '' || value === 'ALL') return;
      params.set(key, value);
    });
    return params.toString();
  }, [filters, showFavoritesOnly]);

  const loadListings = useCallback(async (query) => {
    const activeRequest = ++requestNumber.current;
    setLoading(true);
    setLoadError('');
    try {
      const response = await api.get(`/api/properties/?${query}`);
      if (activeRequest !== requestNumber.current) return;
      const data = response.data;
      const rows = Array.isArray(data) ? data : Array.isArray(data?.results) ? data.results : [];
      setListings(rows);
      setNextUrl(data?.next || null);
      setTotalCount(Number(data?.count ?? rows.length));
    } catch (error) {
      if (activeRequest !== requestNumber.current) return;
      setListings([]);
      setNextUrl(null);
      setTotalCount(0);
      setLoadError('لم نتمكن من تحميل العقارات. تحقق من اتصال الخادم ثم أعد المحاولة.');
      console.error('فشل البحث عن العقارات:', error.response?.data || error);
    } finally {
      if (activeRequest === requestNumber.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => loadListings(filtersQuery), filters.q ? 320 : 40);
    return () => window.clearTimeout(timer);
  }, [filtersQuery, filters.q, loadListings]);

  useEffect(() => {
    const pathMatch = window.location.pathname.match(/^\/property\/(\d+)\/?$/);
    const propertyId = pathMatch?.[1] || new URLSearchParams(window.location.search).get('property');
    if (!propertyId) return;
    const existing = listings.find((item) => String(item.id) === String(propertyId));
    if (existing) setSelectedProperty(existing);
    else {
      api.get(`/api/properties/${propertyId}/`).then((response) => setSelectedProperty(response.data)).catch(() => {});
    }
  }, [listings]);

  useEffect(() => {
    if (selectedProperty?.id) {
      const url = new URL(window.location.href);
      url.searchParams.delete('property');
      url.pathname = `/property/${selectedProperty.id}`;
      window.history.replaceState({}, '', url);
    } else {
      const url = new URL(window.location.href);
      url.searchParams.delete('property');
      if (/^\/property\/\d+\/?$/.test(url.pathname)) url.pathname = '/';
      window.history.replaceState({}, '', url);
    }
  }, [selectedProperty]);

  const setFilter = (name, value) => setFilters((current) => ({ ...current, [name]: value }));
  const resetFilters = () => setFilters(INITIAL_FILTERS);

  const visibleListings = listings;

  const loadMore = async () => {
    if (!nextUrl || loadingMore) return;
    setLoadingMore(true);
    try {
      const response = await api.get(nextUrl);
      const data = response.data;
      const rows = Array.isArray(data) ? data : Array.isArray(data?.results) ? data.results : [];
      setListings((current) => {
        const ids = new Set(current.map((item) => item.id));
        return [...current, ...rows.filter((item) => !ids.has(item.id))];
      });
      setNextUrl(data?.next || null);
    } catch (error) {
      setFeedback({ type: 'error', text: 'تعذر تحميل المزيد من العقارات.' });
    } finally {
      setLoadingMore(false);
    }
  };

  const handleLike = async (property) => {
    if (!isAuthenticated) {
      onAuthRequired?.();
      return;
    }
    if (likingId === property.id) return;
    const wasLiked = Boolean(property.is_liked);
    const previousCount = Number(property.likes_count || 0);
    setLikingId(property.id);
    setListings((current) => current.map((item) => item.id === property.id ? {
      ...item, is_liked: !wasLiked, likes_count: Math.max(0, previousCount + (wasLiked ? -1 : 1)),
    } : item));
    if (selectedProperty?.id === property.id) {
      setSelectedProperty((current) => ({ ...current, is_liked: !wasLiked, likes_count: Math.max(0, previousCount + (wasLiked ? -1 : 1)) }));
    }
    try {
      const response = await api.post(`/api/properties/${property.id}/like/`, {});
      const updated = { is_liked: Boolean(response.data?.is_liked), likes_count: Number(response.data?.likes_count ?? 0) };
      setListings((current) => current.map((item) => item.id === property.id ? { ...item, ...updated } : item));
      setSelectedProperty((current) => current?.id === property.id ? { ...current, ...updated } : current);
    } catch (error) {
      setListings((current) => current.map((item) => item.id === property.id ? { ...item, is_liked: wasLiked, likes_count: previousCount } : item));
      setSelectedProperty((current) => current?.id === property.id ? { ...current, is_liked: wasLiked, likes_count: previousCount } : current);
      setFeedback({ type: 'error', text: 'لم نتمكن من تحديث المفضلة. حاول مجدداً.' });
    } finally {
      setLikingId(null);
    }
  };

  const handleContact = (property) => {
    const ownerId = getOwnerId(property);
    if (!isAuthenticated) {
      onAuthRequired?.();
      return;
    }
    if (ownerId && currentUserId && Number(ownerId) === Number(currentUserId)) {
      setFeedback({ type: 'info', text: 'هذا إعلانك. يمكنك إدارته من قسم «إعلاناتي» في القائمة العلوية.' });
      return;
    }
    onContactOwner?.({
      id: ownerId,
      first_name: property.owner_first_name || '',
      last_name: property.owner_last_name || '',
      full_name: getOwnerName(property),
    });
  };

  const openCreateForm = () => {
    if (!isAuthenticated) {
      onAuthRequired?.();
      return;
    }
    setFeedback(null);
    setShowCreateForm((current) => !current);
    window.setTimeout(() => document.getElementById('create-property-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  };

  const onImagesSelected = (event) => {
    const incoming = Array.from(event.target.files || []);
    if (!incoming.length) return;
    const combined = [...selectedImages, ...incoming];
    if (combined.length > 10) {
      setFeedback({ type: 'error', text: 'يمكنك رفع 10 صور كحد أقصى للعقار الواحد.' });
      event.target.value = '';
      return;
    }
    const oversized = incoming.find((file) => file.size > 8 * 1024 * 1024);
    if (oversized) {
      setFeedback({ type: 'error', text: 'حجم الصورة الواحدة يجب ألا يتجاوز 8 ميغابايت.' });
      event.target.value = '';
      return;
    }
    const nonImages = incoming.find((file) => !file.type.startsWith('image/'));
    if (nonImages) {
      setFeedback({ type: 'error', text: 'يرجى اختيار ملفات صور فقط.' });
      event.target.value = '';
      return;
    }
    setSelectedImages(combined);
    setImagePreviews((current) => [...current, ...incoming.map((file) => URL.createObjectURL(file))]);
    event.target.value = '';
  };

  const removeImage = (index) => {
    URL.revokeObjectURL(imagePreviews[index]);
    setSelectedImages((current) => current.filter((_, imageIndex) => imageIndex !== index));
    setImagePreviews((current) => current.filter((_, imageIndex) => imageIndex !== index));
  };

  useEffect(() => { previewsRef.current = imagePreviews; }, [imagePreviews]);
  useEffect(() => () => previewsRef.current.forEach((url) => URL.revokeObjectURL(url)), []);

  const handleCreateProperty = async (event) => {
    event.preventDefault();
    if (!formData.title.trim() || !formData.price || creating) return;
    setCreating(true);
    setFeedback(null);
    const payload = new FormData();
    const requiredFields = ['title', 'description', 'listing_type', 'property_type', 'governorate', 'city', 'neighborhood', 'price', 'currency', 'floor_number', 'furnishing'];
    requiredFields.forEach((key) => payload.append(key, String(formData[key] ?? '').trim()));
    ['area_sqm', 'bedrooms', 'bathrooms'].forEach((key) => {
      if (formData[key] !== '') payload.append(key, formData[key]);
    });
    payload.append('is_negotiable', String(formData.is_negotiable));
    selectedImages.forEach((file) => payload.append('images', file));
    try {
      const response = await api.post('/api/properties/', payload);
      const created = response.data;
      setListings((current) => [created, ...current.filter((item) => item.id !== created.id)]);
      setTotalCount((current) => current + 1);
      onPropertyCreated?.(created);
      setFormData(INITIAL_FORM);
      setSelectedImages([]);
      imagePreviews.forEach((url) => URL.revokeObjectURL(url));
      setImagePreviews([]);
      setShowCreateForm(false);
      setFeedback({ type: 'success', text: 'تم نشر إعلانك بنجاح. أصبح ظاهراً في نتائج البحث.' });
    } catch (error) {
      const data = error.response?.data;
      const message = typeof data === 'string' ? data : data?.detail || Object.values(data || {}).flat().join(' ') || 'تعذر نشر الإعلان. تحقق من البيانات ثم حاول مجدداً.';
      setFeedback({ type: 'error', text: message });
    } finally {
      setCreating(false);
    }
  };

  const resultCountLabel = totalCount;
  const activeFilterCount = Object.entries(filters).filter(([key, value]) => key !== 'q' && key !== 'ordering' && value && value !== 'ALL').length;

  return (
    <div className={`market-page ${darkMode ? 'market-dark' : ''}`}>
      <section className="market-hero">
        <div className="hero-pattern" aria-hidden="true" />
        <div className="hero-inner">
          <div className="hero-copy">
            <span className="hero-eyebrow"><i /> السوق العقاري السوري في مكان واحد</span>
            <h1>بيتك القادم<br /><em>يبدأ من هنا.</em></h1>
            <p>ابحث عن منزل يناسب حياتك، أو اعرض عقارك أمام الباحثين عن منزل مناسب. تجربة عقارية أوضح وأسهل في جميع المحافظات السورية.</p>
            <div className="hero-proof">
              <span><b>⌖</b> جميع المحافظات السورية</span>
              <span><b>✓</b> تواصل مباشر مع المعلنين</span>
            </div>
          </div>
          <div className="hero-visual" aria-hidden="true">
            <div className="hero-sun" />
            <div className="hero-building building-back"><span /><span /><span /><span /></div>
            <div className="hero-building building-front"><span /><span /><span /><span /><i /></div>
            <div className="hero-ground" />
            <div className="hero-note"><span>⌂</span><div><strong>فرصتك أقرب</strong><small>ابحث بثقة وراحة</small></div></div>
          </div>
        </div>
        <div className="hero-search-wrap">
          <form className="hero-search" onSubmit={(event) => { event.preventDefault(); document.getElementById('property-results')?.scrollIntoView({ behavior: 'smooth' }); }}>
            <div className="search-field search-keyword"><span className="search-icon">⌕</span><div><label htmlFor="market-search">ماذا تبحث عنه؟</label><input id="market-search" type="search" placeholder="اسم المنطقة، العقار أو كلمة مفتاحية" value={filters.q} onChange={(event) => setFilter('q', event.target.value)} /></div></div>
            <div className="search-field"><span className="search-icon">⌖</span><div><label htmlFor="hero-governorate">المحافظة</label><select id="hero-governorate" value={filters.governorate} onChange={(event) => setFilter('governorate', event.target.value)}><option value="ALL">كل المحافظات</option>{GOVERNORATES.map((gov) => <option key={gov}>{gov}</option>)}</select></div></div>
            <div className="search-field"><span className="search-icon">⌂</span><div><label htmlFor="hero-listing">نوع العرض</label><select id="hero-listing" value={filters.listing_type} onChange={(event) => setFilter('listing_type', event.target.value)}><option value="ALL">بيع أو إيجار</option><option value="للبيع">للبيع</option><option value="للإيجار">للإيجار</option></select></div></div>
            <button className="search-submit" type="submit">ابحث الآن <span>←</span></button>
          </form>
        </div>
      </section>

      <section className="market-intro" id="how-it-works">
        <div><span className="section-kicker">اكتشف الخيارات</span><h2>مساحتك للعثور على <em>المكان المناسب</em></h2><p>كل ما تحتاجه للبحث عن العقارات أو نشر إعلانك، بخطوات بسيطة ومعلومات واضحة.</p></div>
        <div className="intro-actions"><button type="button" className="outline-action" onClick={openCreateForm}>＋ أضف عقارك</button></div>
      </section>

      <section className="quick-categories" aria-label="أنواع العقارات">
        {[
          ['⌂', 'شقق سكنية', 'شقة'], ['⌂', 'منازل وفلل', 'منزل'], ['▤', 'أراضٍ', 'أرض'],
          ['▦', 'محلات تجارية', 'محل تجاري'], ['▧', 'مكاتب', 'مكتب'],
        ].map(([icon, label, value]) => (
          <button type="button" key={value} className={filters.property_type === value ? 'category-chip selected' : 'category-chip'} onClick={() => setFilter('property_type', filters.property_type === value ? 'ALL' : value)}>
            <span>{icon}</span><strong>{label}</strong><small>تصفّح العروض</small>
          </button>
        ))}
      </section>

      <section className="market-results-section" id="property-results">
        <div className="results-heading">
          <div><span className="section-kicker">قائمة العقارات</span><h2>أحدث العقارات <em>المتاحة</em></h2><p>اختر، قارن، وتواصل مباشرة مع صاحب الإعلان.</p></div>
          <div className="results-heading-actions">
            <button type="button" className={showFavoritesOnly ? 'favorites-filter active' : 'favorites-filter'} onClick={() => setShowFavoritesOnly((value) => !value)} disabled={!isAuthenticated}>♡ المفضلة</button>
            <button type="button" className="outline-action" onClick={openCreateForm}>＋ نشر إعلان</button>
          </div>
        </div>

        <div className="market-workspace">
          <aside className="filter-panel">
            <div className="filter-panel-title"><h3>تصفية النتائج</h3><span>{activeFilterCount} فلاتر</span></div>
            <Field label="نوع العملية"><select value={filters.listing_type} onChange={(event) => setFilter('listing_type', event.target.value)}><option value="ALL">بيع وإيجار</option><option value="للبيع">للبيع</option><option value="للإيجار">للإيجار</option></select></Field>
            <Field label="المحافظة"><select value={filters.governorate} onChange={(event) => setFilter('governorate', event.target.value)}><option value="ALL">كل المحافظات</option>{GOVERNORATES.map((gov) => <option key={gov}>{gov}</option>)}</select></Field>
            <Field label="نوع العقار"><select value={filters.property_type} onChange={(event) => setFilter('property_type', event.target.value)}><option value="ALL">جميع الأنواع</option>{PROPERTY_TYPES.map((type) => <option key={type}>{type}</option>)}</select></Field>
            <Field label="المدينة أو المنطقة"><input type="text" placeholder="مثال: المزة، الحمدانية" value={filters.city} onChange={(event) => setFilter('city', event.target.value)} /></Field>
            <div className="filter-divider" />
            <div className="filter-group-title">نطاق السعر</div>
            <div className="filter-two-cols"><Field label="من"><input type="number" min="0" placeholder={filters.currency === 'ALL' ? 'اختر العملة أولاً' : '0'} disabled={filters.currency === 'ALL'} value={filters.min_price} onChange={(event) => setFilter('min_price', event.target.value)} /></Field><Field label="إلى"><input type="number" min="0" placeholder={filters.currency === 'ALL' ? 'اختر العملة أولاً' : 'بدون حد'} disabled={filters.currency === 'ALL'} value={filters.max_price} onChange={(event) => setFilter('max_price', event.target.value)} /></Field></div>
            <Field label="العملة"><select value={filters.currency} onChange={(event) => setFilters((current) => ({ ...current, currency: event.target.value, ...(event.target.value === 'ALL' ? { min_price: '', max_price: '' } : {}) }))}><option value="ALL">كل العملات</option><option value="USD">دولار أمريكي</option><option value="SYP">ليرة سورية</option></select></Field>
            <button type="button" className="advanced-toggle" onClick={() => setShowAdvanced((value) => !value)}>{showAdvanced ? 'إخفاء الفلاتر الإضافية' : 'المزيد من خيارات البحث'} <span>{showAdvanced ? '−' : '+'}</span></button>
            {showAdvanced && <div className="advanced-filters">
              <div className="filter-two-cols"><Field label="المساحة من (م²)"><input type="number" min="0" value={filters.min_area} onChange={(event) => setFilter('min_area', event.target.value)} /></Field><Field label="المساحة إلى (م²)"><input type="number" min="0" value={filters.max_area} onChange={(event) => setFilter('max_area', event.target.value)} /></Field></div>
              <Field label="عدد غرف النوم على الأقل"><select value={filters.bedrooms} onChange={(event) => setFilter('bedrooms', event.target.value)}><option value="">أي عدد</option>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} غرف أو أكثر</option>)}</select></Field>
              <Field label="حالة الفرش"><select value={filters.furnishing} onChange={(event) => setFilter('furnishing', event.target.value)}><option value="ALL">جميع الحالات</option><option>مفروش</option><option>نصف مفروش</option><option>غير مفروش</option></select></Field>
            </div>}
            <button type="button" className="reset-filters" onClick={resetFilters}>إعادة ضبط الفلاتر ↺</button>
            <div className="filter-help"><span>؟</span><div><strong>تحتاج مساعدة؟</strong><small>ابدأ بالبحث عن المحافظة ونوع العقار، ثم ضيّق النتائج حسب السعر والمساحة.</small></div></div>
          </aside>

          <div className="results-column">
            <div className="results-toolbar">
              <div><strong>{showFavoritesOnly ? visibleListings.length : resultCountLabel}</strong><span> عقار مطابق</span></div>
              <div className="toolbar-controls">
                <label className="sort-control"><span>ترتيب حسب</span><select value={filters.ordering} onChange={(event) => setFilter('ordering', event.target.value)}><option value="-created_at">الأحدث أولاً</option><option value="price">السعر: الأقل</option><option value="-price">السعر: الأعلى</option><option value="-area_sqm">المساحة الأكبر</option></select></label>
                <div className="view-switch"><button type="button" className={layoutMode === 'grid' ? 'active' : ''} onClick={() => setLayoutMode('grid')} aria-label="عرض شبكي">▦</button><button type="button" className={layoutMode === 'list' ? 'active' : ''} onClick={() => setLayoutMode('list')} aria-label="عرض قائمة">☷</button></div>
              </div>
            </div>

            {feedback && <div className={`market-feedback ${feedback.type}`} role="status">{feedback.text}<button type="button" onClick={() => setFeedback(null)}>×</button></div>}

            {showCreateForm && <form id="create-property-form" className="create-property-panel" onSubmit={handleCreateProperty}>
              <div className="create-panel-heading"><div><span className="section-kicker">إعلان جديد</span><h3>أضف تفاصيل عقارك</h3><p>املأ البيانات الأساسية لمساعدة المهتمين على العثور على إعلانك.</p></div><button type="button" className="panel-close" onClick={() => setShowCreateForm(false)}>×</button></div>
              <div className="create-form-grid">
                <Field label="عنوان الإعلان *" className="span-two"><input type="text" required maxLength="200" placeholder="مثال: شقة مشمسة للبيع في المزة" value={formData.title} onChange={(event) => setFormData({ ...formData, title: event.target.value })} /></Field>
                <Field label="نوع العرض *"><select value={formData.listing_type} onChange={(event) => setFormData({ ...formData, listing_type: event.target.value })}><option>للبيع</option><option>للإيجار</option></select></Field>
                <Field label="نوع العقار *"><select value={formData.property_type} onChange={(event) => setFormData({ ...formData, property_type: event.target.value })}>{PROPERTY_TYPES.map((type) => <option key={type}>{type}</option>)}</select></Field>
                <Field label="المحافظة *"><select value={formData.governorate} onChange={(event) => setFormData({ ...formData, governorate: event.target.value })}>{GOVERNORATES.map((gov) => <option key={gov}>{gov}</option>)}</select></Field>
                <Field label="المدينة"><input type="text" placeholder="مثال: دمشق" value={formData.city} onChange={(event) => setFormData({ ...formData, city: event.target.value })} /></Field>
                <Field label="الحي أو المنطقة"><input type="text" placeholder="مثال: المزة - فيلات" value={formData.neighborhood} onChange={(event) => setFormData({ ...formData, neighborhood: event.target.value })} /></Field>
                <div className="field-row span-two"><Field label="خط العرض (اختياري)"><input type="number" step="any" min="-90" max="90" placeholder="33.5138" value={formData.latitude} onChange={event=>setFormData({...formData,latitude:event.target.value})}/></Field><Field label="خط الطول (اختياري)"><input type="number" step="any" min="-180" max="180" placeholder="36.2765" value={formData.longitude} onChange={event=>setFormData({...formData,longitude:event.target.value})}/></Field></div>
                <div className="field-row span-two">
                  <Field label="السعر *"><input type="number" min="1" step="any" required placeholder="أدخل السعر" value={formData.price} onChange={(event) => setFormData({ ...formData, price: event.target.value })} /></Field>
                  <Field label="العملة"><select value={formData.currency} onChange={(event) => setFormData({ ...formData, currency: event.target.value })}><option value="USD">دولار أمريكي ($)</option><option value="SYP">ليرة سورية (ل.س)</option></select></Field>
                </div>
                <Field label="المساحة (م²)"><input type="number" min="1" step="any" placeholder="مثال: 120" value={formData.area_sqm} onChange={(event) => setFormData({ ...formData, area_sqm: event.target.value })} /></Field>
                <Field label="غرف النوم"><select value={formData.bedrooms} onChange={(event) => setFormData({ ...formData, bedrooms: event.target.value })}><option value="">غير محدد</option>{[0, 1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{n === 0 ? 'استوديو' : n}</option>)}</select></Field>
                <Field label="الحمامات"><select value={formData.bathrooms} onChange={(event) => setFormData({ ...formData, bathrooms: event.target.value })}><option value="">غير محدد</option>{[1, 2, 3, 4, 5, 6].map((n) => <option key={n}>{n}</option>)}</select></Field>
                <Field label="الطابق"><input type="text" placeholder="مثال: الثالث" value={formData.floor_number} onChange={(event) => setFormData({ ...formData, floor_number: event.target.value })} /></Field>
                <Field label="حالة الفرش"><select value={formData.furnishing} onChange={(event) => setFormData({ ...formData, furnishing: event.target.value })}><option value="">غير محدد</option><option>غير مفروش</option><option>مفروش</option><option>نصف مفروش</option></select></Field>
                <label className="negotiable-check span-two"><input type="checkbox" checked={formData.is_negotiable} onChange={(event) => setFormData({ ...formData, is_negotiable: event.target.checked })} /><span>السعر قابل للتفاوض</span></label>
                <Field label="وصف العقار" className="span-two"><textarea rows="4" maxLength="3000" placeholder="أضف معلومات مفيدة مثل حالة العقار، الإطلالة، الخدمات القريبة، والتفاصيل التي تهم المشتري أو المستأجر..." value={formData.description} onChange={(event) => setFormData({ ...formData, description: event.target.value })} /></Field>
                <div className="upload-area span-two"><div><strong>صور العقار</strong><small>ارفع حتى 10 صور، بحد أقصى 8 ميغابايت للصورة.</small></div><label className="upload-button">＋ اختيار الصور<input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={onImagesSelected} /></label></div>
                {imagePreviews.length > 0 && <div className="image-preview-grid span-two">{imagePreviews.map((image, index) => <div className="image-preview-item" key={image}><img src={image} alt={`معاينة ${index + 1}`} /><button type="button" onClick={() => removeImage(index)} aria-label="حذف الصورة">×</button>{index === 0 && <small>الصورة الرئيسية</small>}</div>)}</div>}
              </div>
              <div className="create-form-footer"><p>بنشر الإعلان، تؤكد أن المعلومات والصور تخص العقار المعروض وأن لديك حق نشرها.</p><div><button type="button" className="cancel-create" onClick={() => setShowCreateForm(false)}>إلغاء</button><button type="submit" className="submit-create" disabled={creating}>{creating ? 'جارٍ النشر...' : 'نشر الإعلان الآن'} <span>↗</span></button></div></div>
            </form>}

            {loading && listings.length === 0 ? <div className="listings-loading"><span className="loading-spinner" />جارٍ تحميل العقارات...</div> : null}
            {loadError && <div className="empty-results"><span>!</span><h3>تعذر تحميل النتائج</h3><p>{loadError}</p><button type="button" className="outline-action" onClick={() => loadListings(filtersQuery)}>إعادة المحاولة</button></div>}
            {!loading && !loadError && visibleListings.length === 0 && <div className="empty-results"><span>⌂</span><h3>{showFavoritesOnly ? 'لا توجد عقارات محفوظة بعد' : 'لم نعثر على عقارات مطابقة'}</h3><p>{showFavoritesOnly ? 'اضغط على رمز القلب في أي إعلان لحفظه في المفضلة.' : 'جرّب تغيير كلمات البحث أو تخفيف الفلاتر للوصول إلى نتائج أكثر.'}</p><button type="button" className="outline-action" onClick={() => { resetFilters(); setShowFavoritesOnly(false); }}>عرض جميع العقارات</button></div>}
            <div className={`property-grid ${layoutMode === 'list' ? 'list-layout' : ''}`}>
              {visibleListings.map((property) => (
                <PropertyCard
                  key={property.id}
                  property={property}
                  isOwn={currentUserId !== null && Number(getOwnerId(property)) === Number(currentUserId)}
                  onOpen={(item) => setSelectedProperty(item)}
                  onContact={handleContact}
                  onLike={handleLike}
                  liking={likingId === property.id}
                />
              ))}
            </div>
            {loading && listings.length > 0 && <div className="inline-loading"><span className="loading-spinner" />تحديث النتائج...</div>}
            {nextUrl && <div className="load-more-wrap"><button type="button" className="load-more-button" onClick={loadMore} disabled={loadingMore}>{loadingMore ? 'جارٍ تحميل المزيد...' : 'عرض المزيد من العقارات'} <span>↓</span></button></div>}
          </div>
        </div>
      </section>

      <section className="publish-banner">
        <div className="publish-banner-icon">⌂</div>
        <div><span>هل لديك عقار للبيع أو للإيجار؟</span><h2>اجعل إعلانك يصل إلى الشخص المناسب.</h2><p>أضف التفاصيل والصور، ودع الباحثين عن العقارات يتواصلون معك مباشرة.</p></div>
        <button type="button" onClick={openCreateForm}>انشر عقارك مجاناً <span>↗</span></button>
      </section>

      {selectedProperty && <PropertyDetailsModal
        property={selectedProperty}
        onClose={() => setSelectedProperty(null)}
        onContact={(property) => { setSelectedProperty(null); handleContact(property); }}
        onLike={handleLike}
        liking={likingId === selectedProperty.id}
      />}
    </div>
  );
};

export default Dashboard;
