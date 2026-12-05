import React, { useState, useMemo, useEffect } from 'react';
import { API_BASE, api } from './apiConfig';

const DEFAULT_GOVERNORATES = [
  'دمشق',
  'ريف دمشق',
  'حلب',
  'حمص',
  'حماة',
  'اللاذقية',
  'طرطوس',
  'إدلب',
  'درعا',
  'السويداء',
  'القنيطرة',
  'دير الزور',
  'الرقة',
  'الحسكة',
];

const getOwnerId = (prop) => {
  if (!prop) return null;
  if (typeof prop.owner === 'object' && prop.owner !== null) {
    return prop.owner.id ?? prop.owner.user_id ?? null;
  }
  return prop.owner ?? prop.owner_id ?? prop.user_id ?? null;
};

const getPropertyArea = (prop) => {
  if (!prop) return '';
  return prop.area_sqm ?? prop.area ?? prop.space ?? '';
};

const formatSypPrice = (price, currency = 'SYP') => {
  if (price === undefined || price === null || price === '') return null;
  const num = Number(price);
  const suffix = currency === 'USD' ? '$' : 'ل.س';
  if (Number.isNaN(num)) return `${price} ${suffix}`;
  return `${num.toLocaleString('ar-SY')} ${suffix}`;
};

const resolveMediaUrl = (url) => {
  if (!url) return null;
  if (url.startsWith('blob:') || url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }
  return `${API_BASE}${url.startsWith('/') ? '' : '/'}${url}`;
};

const extractPropertyImageItems = (prop) => {
  const items = [];
  if (!Array.isArray(prop?.images)) return items;

  prop.images.forEach((item, idx) => {
    const rawUrl = typeof item === 'string' ? item : item?.image || item?.url;
    const resolvedUrl = resolveMediaUrl(rawUrl);
    if (!resolvedUrl) return;

    const id = typeof item === 'object' && item !== null ? item.id ?? null : null;
    items.push({
      key: id !== null ? `id-${id}` : `idx-${idx}-${resolvedUrl}`,
      id,
      url: resolvedUrl,
      raw: item,
    });
  });

  return items;
};

const extractPropertyImages = (prop) => {
  return extractPropertyImageItems(prop).map((i) => i.url);
};

const INITIAL_EDIT_FORM = {
  title: '',
  description: '',
  price: '',
  area_sqm: '',
  listing_type: 'للبيع',
  property_type: 'شقة',
  governorate: 'دمشق',
  city: '',
  neighborhood: '',
  currency: 'USD',
  is_negotiable: false,
  bedrooms: '',
  bathrooms: '',
  floor_number: '',
  furnishing: '',
  existingImages: [],
  removedImageIds: [],
  newImages: [],
  newImagePreviews: [],
};

const MyProperties = ({
  properties = [],
  darkMode,
  currentUserId,
  onBackToDashboard,
  onPropertyUpdated,
  onPropertyDeleted,
}) => {
  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(INITIAL_EDIT_FORM);
  const [savingId, setSavingId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const [lightboxData, setLightboxData] = useState(null);
  const [ownedRecords, setOwnedRecords] = useState(properties);

  useEffect(() => {
    if (!lightboxData) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setLightboxData(null);
      } else if (e.key === 'ArrowRight') {
        setLightboxData((prev) => {
          if (!prev || prev.images.length <= 1) return prev;
          return {
            ...prev,
            index: (prev.index - 1 + prev.images.length) % prev.images.length,
          };
        });
      } else if (e.key === 'ArrowLeft') {
        setLightboxData((prev) => {
          if (!prev || prev.images.length <= 1) return prev;
          return {
            ...prev,
            index: (prev.index + 1) % prev.images.length,
          };
        });
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxData]);

  const cleanupPreviews = (previews = []) => {
    previews.forEach((url) => {
      if (typeof url === 'string' && url.startsWith('blob:')) {
        URL.revokeObjectURL(url);
      }
    });
  };

  useEffect(() => {
    let cancelled = false;
    api.get('/api/properties/?mine=1&page_size=48')
      .then((response) => {
        if (cancelled) return;
        const data = response.data;
        const rows = Array.isArray(data) ? data : Array.isArray(data?.results) ? data.results : [];
        setOwnedRecords(rows);
      })
      .catch((error) => console.error('تعذر تحميل إعلاناتك:', error.response?.data || error));
    return () => { cancelled = true; };
  }, []);

  const myProperties = useMemo(() => {
    const list = Array.isArray(ownedRecords) ? ownedRecords : [];
    if (currentUserId === null || currentUserId === undefined) return [];
    return list.filter((prop) => Number(getOwnerId(prop)) === Number(currentUserId));
  }, [ownedRecords, currentUserId]);

  const startEdit = (prop) => {
    cleanupPreviews(editForm.newImagePreviews);
    setFeedback(null);
    setEditingId(prop.id);
    setEditForm({
      title: prop.title || '',
      description: prop.description || '',
      price: prop.price ?? '',
      area_sqm: getPropertyArea(prop),
      listing_type: prop.listing_type || 'للبيع',
      property_type: prop.property_type || 'شقة',
      governorate: prop.governorate || 'دمشق',
      city: prop.city || '',
      neighborhood: prop.neighborhood || '',
      currency: prop.currency || 'USD',
      is_negotiable: Boolean(prop.is_negotiable),
      bedrooms: prop.bedrooms ?? '',
      bathrooms: prop.bathrooms ?? '',
      floor_number: prop.floor_number || '',
      furnishing: prop.furnishing || '',
      existingImages: extractPropertyImageItems(prop),
      removedImageIds: [],
      newImages: [],
      newImagePreviews: [],
    });
  };

  const cancelEdit = () => {
    cleanupPreviews(editForm.newImagePreviews);
    setEditingId(null);
    setEditForm(INITIAL_EDIT_FORM);
  };

  const handleRemoveExistingImage = (imgItem) => {
    setEditForm((prev) => ({
      ...prev,
      existingImages: prev.existingImages.filter((item) => item.key !== imgItem.key),
      removedImageIds:
        imgItem.id !== null && imgItem.id !== undefined
          ? [...prev.removedImageIds, imgItem.id]
          : prev.removedImageIds,
    }));
  };

  const handleAddNewEditImages = (e) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const totalImages = editForm.existingImages.length + editForm.newImages.length + files.length;
    if (totalImages > 10) {
      setFeedback({ type: 'error', text: 'يمكنك الاحتفاظ بما يصل إلى 10 صور للعقار.' });
      e.target.value = '';
      return;
    }
    const invalidFile = files.find((file) => !['image/jpeg', 'image/png', 'image/webp'].includes(file.type));
    if (invalidFile) {
      setFeedback({ type: 'error', text: 'الصيغ المدعومة هي JPG وPNG وWEBP فقط.' });
      e.target.value = '';
      return;
    }
    const oversized = files.find((file) => file.size > 8 * 1024 * 1024);
    if (oversized) {
      setFeedback({ type: 'error', text: 'يجب ألا يتجاوز حجم الصورة الواحدة 8 ميغابايت.' });
      e.target.value = '';
      return;
    }

    const previews = files.map((file) => URL.createObjectURL(file));
    setEditForm((prev) => ({
      ...prev,
      newImages: [...prev.newImages, ...files],
      newImagePreviews: [...prev.newImagePreviews, ...previews],
    }));
    e.target.value = '';
  };

  const handleRemoveNewEditImage = (idxToRemove) => {
    const targetUrl = editForm.newImagePreviews[idxToRemove];
    if (targetUrl && targetUrl.startsWith('blob:')) {
      URL.revokeObjectURL(targetUrl);
    }
    setEditForm((prev) => ({
      ...prev,
      newImages: prev.newImages.filter((_, idx) => idx !== idxToRemove),
      newImagePreviews: prev.newImagePreviews.filter((_, idx) => idx !== idxToRemove),
    }));
  };

  const handleSaveEdit = async (e, propId) => {
    e.preventDefault();
    if (!propId || savingId) return;

    setSavingId(propId);
    setFeedback(null);

    try {
      const payload = new FormData();
      payload.append('title', editForm.title.trim());
      payload.append('description', editForm.description.trim());
      payload.append('price', editForm.price);
      payload.append('area_sqm', editForm.area_sqm === null || editForm.area_sqm === undefined ? '' : String(editForm.area_sqm).trim());
      payload.append('listing_type', editForm.listing_type);
      payload.append('property_type', editForm.property_type);
      payload.append('governorate', editForm.governorate);
      payload.append('city', editForm.city);
      payload.append('neighborhood', editForm.neighborhood);
      payload.append('currency', editForm.currency);
      payload.append('is_negotiable', String(editForm.is_negotiable));
      ['bedrooms', 'bathrooms'].forEach((field) => payload.append(field, editForm[field] ?? ''));
      payload.append('floor_number', editForm.floor_number);
      payload.append('furnishing', editForm.furnishing);

      editForm.removedImageIds.forEach((imgId) => {
        payload.append('deleted_image_ids', String(imgId));
      });

      editForm.newImages.forEach((file) => {
        payload.append('images', file);
      });

      const res = await api.patch(`/api/properties/${propId}/`, payload);

      const fallbackImages = [
        ...editForm.existingImages.map((item) => item.raw),
        ...editForm.newImagePreviews,
      ];

      const updatedPayload =
        res.data && typeof res.data === 'object'
          ? {
              ...res.data,
              area_sqm: res.data.area_sqm ?? (editForm.area_sqm === '' ? null : editForm.area_sqm),
              images:
                Array.isArray(res.data.images) &&
                (res.data.images.length > 0 ||
                  editForm.removedImageIds.length > 0 ||
                  editForm.newImages.length > 0)
                  ? res.data.images
                  : fallbackImages,
            }
          : {
              id: propId,
              title: editForm.title.trim(),
              description: editForm.description.trim(),
              price: editForm.price,
              area_sqm: editForm.area_sqm === '' ? null : editForm.area_sqm,
              listing_type: editForm.listing_type,
              property_type: editForm.property_type,
              governorate: editForm.governorate,
              city: editForm.city,
              neighborhood: editForm.neighborhood,
              currency: editForm.currency,
              is_negotiable: editForm.is_negotiable,
              bedrooms: editForm.bedrooms,
              bathrooms: editForm.bathrooms,
              floor_number: editForm.floor_number,
              furnishing: editForm.furnishing,
              images: fallbackImages,
            };

      setOwnedRecords((previous) => previous.map((item) => item.id === propId ? { ...item, ...updatedPayload } : item));
      if (typeof onPropertyUpdated === 'function') {
        onPropertyUpdated(updatedPayload);
      }

      setFeedback({ type: 'success', text: 'تم تحديث بيانات وصور العقار بنجاح.' });
      cancelEdit();
    } catch (err) {
      console.error('خطأ في تعديل العقار:', err.response?.data || err);
      const msg =
        err.response?.data?.detail || 'تعذر تعديل العقار. تأكد من صلاحية الملكية وصحة البيانات.';
      setFeedback({ type: 'error', text: msg });
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (prop) => {
    if (!prop?.id || deletingId) return;
    const confirmed = window.confirm(`هل أنت متأكد من حذف العقار "${prop.title || prop.id}"؟`);
    if (!confirmed) return;

    setDeletingId(prop.id);
    setFeedback(null);

    try {
      await api.delete(`/api/properties/${prop.id}/`);
      setOwnedRecords((previous) => previous.filter((item) => item.id !== prop.id));
      if (typeof onPropertyDeleted === 'function') {
        onPropertyDeleted(prop.id);
      }
      if (editingId === prop.id) cancelEdit();
      setFeedback({ type: 'success', text: 'تم حذف العقار بنجاح.' });
    } catch (err) {
      console.error('خطأ في حذف العقار:', err.response?.data || err);
      const msg = err.response?.data?.detail || 'تعذر حذف العقار.';
      setFeedback({ type: 'error', text: msg });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="max-w-5xl mx-auto w-full space-y-6" dir="rtl">
      <div
        className={`p-5 rounded-3xl border shadow-sm flex items-center justify-between gap-4 ${
          darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-800'
        }`}
      >
        <div>
          <h2 className="text-xl font-black">عقاراتي ({myProperties.length})</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            إدارة، تعديل، أو حذف العقارات التي قمت بنشرها واستعراض جميع صورها
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToDashboard}
          className={`px-4 py-2 rounded-2xl text-xs font-bold border transition ${
            darkMode
              ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
              : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
          }`}
        >
          العودة للسوق العقاري
        </button>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-2xl text-xs font-bold border ${
            feedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-500'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-500'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {myProperties.length === 0 ? (
        <div
          className={`p-10 rounded-3xl border text-center space-y-3 ${
            darkMode ? 'bg-slate-900 border-slate-800 text-slate-400' : 'bg-white border-slate-200 text-slate-500'
          }`}
        >
          <p className="text-sm font-bold">ليس لديك أي عقارات منشورة حتى الآن.</p>
          <button
            type="button"
            onClick={onBackToDashboard}
            className="px-4 py-2 rounded-2xl text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white"
          >
            إضافة عقار من الصفحة الرئيسية
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {myProperties.map((prop) => {
            const galleryImages = extractPropertyImages(prop);
            const isEditing = editingId === prop.id;
            const formattedPrice = formatSypPrice(prop.price, prop.currency);
            const areaValue = getPropertyArea(prop);

            return (
              <article
                key={prop.id}
                className={`p-5 rounded-3xl border shadow-sm space-y-4 ${
                  darkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-slate-200 text-slate-800'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="min-w-0">
                    <h3 className="text-base font-black truncate">
                      {prop.title || 'عقار بدون عنوان'}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mt-1">
                      <span className="px-2 py-0.5 rounded-lg bg-blue-500/10 text-blue-500 font-bold">
                        {prop.listing_type || 'للبيع'}
                      </span>
                      <span>📍 {[prop.neighborhood, prop.city, prop.governorate].filter(Boolean).join('، ') || 'غير محدد'}</span>
                      <span>{prop.property_type || 'عقار'}</span>
                      {areaValue !== '' && areaValue !== null && (
                        <span>📐 {Number(areaValue).toLocaleString('ar-SY')} م²</span>
                      )}
                      <span>🖼️ {galleryImages.length} صور</span>
                      {formattedPrice && (
                        <span className="font-black text-emerald-500">
                          {formattedPrice}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => (isEditing ? cancelEdit() : startEdit(prop))}
                      className="px-3.5 py-2 rounded-xl text-xs font-bold bg-amber-500/15 text-amber-500 hover:bg-amber-500/25 transition"
                    >
                      {isEditing ? 'إلغاء التعديل' : '✏️ تعديل'}
                    </button>

                    <button
                      type="button"
                      disabled={deletingId === prop.id}
                      onClick={() => handleDelete(prop)}
                      className="px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-500/15 text-rose-500 hover:bg-rose-500/25 disabled:opacity-50 transition"
                    >
                      {deletingId === prop.id ? 'جاري الحذف...' : '🗑️ حذف'}
                    </button>
                  </div>
                </div>

                {!isEditing && prop.description && (
                  <p className={`text-xs leading-relaxed ${darkMode ? 'text-slate-300' : 'text-slate-600'}`}>
                    {prop.description}
                  </p>
                )}

                {!isEditing && galleryImages.length > 0 && (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                      {galleryImages.map((imgUrl, imgIdx) => (
                        <div
                          key={`${imgUrl}-${imgIdx}`}
                          className="relative group h-28 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800"
                        >
                          <img
                            src={imgUrl}
                            alt={`${prop.title || 'عقار'} - ${imgIdx + 1}`}
                            onClick={() =>
                              setLightboxData({
                                title: prop.title || 'عقار',
                                images: galleryImages,
                                index: imgIdx,
                              })
                            }
                            title="اضغط لفتح الصورة لوحدها بحجم كبير"
                            className="w-full h-full object-cover cursor-zoom-in transition-transform duration-200 group-hover:scale-105"
                          />

                          <button
                            type="button"
                            onClick={() =>
                              setLightboxData({
                                title: prop.title || 'عقار',
                                images: galleryImages,
                                index: imgIdx,
                              })
                            }
                            title={`فتح الصورة ${imgIdx + 1} لوحدها`}
                            className="absolute bottom-2 left-2 px-2 py-1 rounded-lg bg-black/70 hover:bg-black text-white text-[10px] font-bold transition"
                          >
                            🔍 فتح
                          </button>

                          {imgIdx === 0 && (
                            <span className="absolute top-2 right-2 px-2 py-0.5 rounded-md bg-black/60 text-white text-[10px] font-bold">
                              رئيسية
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {isEditing && (
                  <form
                    onSubmit={(e) => handleSaveEdit(e, prop.id)}
                    className={`pt-4 border-t space-y-4 ${
                      darkMode ? 'border-slate-800' : 'border-slate-100'
                    }`}
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-400 mb-1">
                          عنوان العقار
                        </label>
                        <input
                          type="text"
                          required
                          value={editForm.title}
                          onChange={(e) => setEditForm((prev) => ({ ...prev, title: e.target.value }))}
                          className={`w-full px-3.5 py-2 rounded-2xl text-xs font-semibold border outline-none ${
                            darkMode
                              ? 'bg-slate-800 border-slate-700 text-white'
                              : 'bg-slate-50 border-slate-200 text-slate-800'
                          }`}
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-400 mb-1">
                          السعر ({editForm.currency === 'USD' ? 'دولار' : 'ل.س'})
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          required
                          value={editForm.price}
                          onChange={(e) => setEditForm((prev) => ({ ...prev, price: e.target.value }))}
                          className={`w-full px-3.5 py-2 rounded-2xl text-xs font-semibold border outline-none ${
                            darkMode
                              ? 'bg-slate-800 border-slate-700 text-white'
                              : 'bg-slate-50 border-slate-200 text-slate-800'
                          }`}
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-400 mb-1">
                          المساحة (م²)
                        </label>
                        <input
                          type="number"
                          min="0"
                          step="any"
                          placeholder="مثال: 120"
                          value={editForm.area_sqm}
                          onChange={(e) =>
                            setEditForm((prev) => ({ ...prev, area_sqm: e.target.value }))
                          }
                          className={`w-full px-3.5 py-2 rounded-2xl text-xs font-semibold border outline-none ${
                            darkMode
                              ? 'bg-slate-800 border-slate-700 text-white'
                              : 'bg-slate-50 border-slate-200 text-slate-800'
                          }`}
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-400 mb-1">
                          نوع العرض
                        </label>
                        <select
                          value={editForm.listing_type}
                          onChange={(e) =>
                            setEditForm((prev) => ({ ...prev, listing_type: e.target.value }))
                          }
                          className={`w-full px-3.5 py-2 rounded-2xl text-xs font-bold border outline-none ${
                            darkMode
                              ? 'bg-slate-800 border-slate-700 text-white'
                              : 'bg-slate-50 border-slate-200 text-slate-800'
                          }`}
                        >
                          <option value="للبيع">للبيع</option>
                          <option value="للإيجار">للإيجار</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-400 mb-1">العملة</label>
                        <select value={editForm.currency} onChange={(e) => setEditForm((prev) => ({ ...prev, currency: e.target.value }))} className={`w-full px-3.5 py-2 rounded-2xl text-xs font-bold border outline-none ${darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'}`}>
                          <option value="USD">دولار أمريكي</option><option value="SYP">ليرة سورية</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-400 mb-1">نوع العقار</label>
                        <select value={editForm.property_type} onChange={(e) => setEditForm((prev) => ({ ...prev, property_type: e.target.value }))} className={`w-full px-3.5 py-2 rounded-2xl text-xs font-bold border outline-none ${darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'}`}>
                          {['شقة', 'منزل', 'فيلا', 'أرض', 'محل تجاري', 'مكتب', 'مزرعة', 'مستودع', 'أخرى'].map((type) => <option key={type}>{type}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-400 mb-1">المدينة</label>
                        <input type="text" value={editForm.city} onChange={(e) => setEditForm((prev) => ({ ...prev, city: e.target.value }))} className={`w-full px-3.5 py-2 rounded-2xl text-xs font-semibold border outline-none ${darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'}`} />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-400 mb-1">الحي أو المنطقة</label>
                        <input type="text" value={editForm.neighborhood} onChange={(e) => setEditForm((prev) => ({ ...prev, neighborhood: e.target.value }))} className={`w-full px-3.5 py-2 rounded-2xl text-xs font-semibold border outline-none ${darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'}`} />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-400 mb-1">غرف النوم</label>
                        <input type="number" min="0" value={editForm.bedrooms} onChange={(e) => setEditForm((prev) => ({ ...prev, bedrooms: e.target.value }))} className={`w-full px-3.5 py-2 rounded-2xl text-xs font-semibold border outline-none ${darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'}`} />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-400 mb-1">الحمامات</label>
                        <input type="number" min="0" value={editForm.bathrooms} onChange={(e) => setEditForm((prev) => ({ ...prev, bathrooms: e.target.value }))} className={`w-full px-3.5 py-2 rounded-2xl text-xs font-semibold border outline-none ${darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'}`} />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-400 mb-1">الطابق</label>
                        <input type="text" value={editForm.floor_number} onChange={(e) => setEditForm((prev) => ({ ...prev, floor_number: e.target.value }))} className={`w-full px-3.5 py-2 rounded-2xl text-xs font-semibold border outline-none ${darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'}`} />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-400 mb-1">حالة الفرش</label>
                        <select value={editForm.furnishing} onChange={(e) => setEditForm((prev) => ({ ...prev, furnishing: e.target.value }))} className={`w-full px-3.5 py-2 rounded-2xl text-xs font-bold border outline-none ${darkMode ? 'bg-slate-800 border-slate-700 text-white' : 'bg-slate-50 border-slate-200 text-slate-800'}`}>
                          <option value="">غير محدد</option><option>غير مفروش</option><option>مفروش</option><option>نصف مفروش</option>
                        </select>
                      </div>
                      <div className="flex items-center gap-2 text-xs font-bold text-slate-400">
                        <input type="checkbox" checked={editForm.is_negotiable} onChange={(e) => setEditForm((prev) => ({ ...prev, is_negotiable: e.target.checked }))} />
                        السعر قابل للتفاوض
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-bold text-slate-400 mb-1">
                          المحافظة
                        </label>
                        <select
                          value={editForm.governorate}
                          onChange={(e) =>
                            setEditForm((prev) => ({ ...prev, governorate: e.target.value }))
                          }
                          className={`w-full px-3.5 py-2 rounded-2xl text-xs font-bold border outline-none ${
                            darkMode
                              ? 'bg-slate-800 border-slate-700 text-white'
                              : 'bg-slate-50 border-slate-200 text-slate-800'
                          }`}
                        >
                          {DEFAULT_GOVERNORATES.map((gov) => (
                            <option key={gov} value={gov}>
                              {gov}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <label className="block text-[11px] font-bold text-slate-400">
                        الصور الحالية للعقار (اضغط × لإزالة صورة محددة)
                      </label>
                      {editForm.existingImages.length === 0 ? (
                        <p className="text-xs text-slate-400">لا توجد صور حالية متبقية.</p>
                      ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                          {editForm.existingImages.map((imgItem, idx) => (
                            <div
                              key={imgItem.key}
                              className="relative h-24 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-700"
                            >
                              <img
                                src={imgItem.url}
                                alt={`صورة حالية ${idx + 1}`}
                                className="w-full h-full object-cover"
                              />
                              <button
                                type="button"
                                onClick={() => handleRemoveExistingImage(imgItem)}
                                title="إزالة هذه الصورة"
                                className="absolute top-1.5 left-1.5 w-6 h-6 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center justify-center shadow"
                              >
                                ×
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="space-y-2">
                      <label className="block text-[11px] font-bold text-slate-400">
                        إضافة صور جديدة (اختياري)
                      </label>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleAddNewEditImages}
                        className={`w-full px-3 py-2 rounded-2xl text-xs border outline-none ${
                          darkMode
                            ? 'bg-slate-800 border-slate-700 text-slate-300'
                            : 'bg-slate-50 border-slate-200 text-slate-600'
                        }`}
                      />

                      {editForm.newImagePreviews.length > 0 && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                          {editForm.newImagePreviews.map((previewUrl, idx) => (
                            <div
                              key={previewUrl}
                              className="relative h-24 rounded-2xl overflow-hidden border border-blue-500/40"
                            >
                              <img
                                src={previewUrl}
                                alt={`صورة جديدة ${idx + 1}`}
                                className="w-full h-full object-cover"
                              />
                              <button
                                type="button"
                                onClick={() => handleRemoveNewEditImage(idx)}
                                title="إزالة الصورة الجديدة"
                                className="absolute top-1.5 left-1.5 w-6 h-6 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold flex items-center justify-center shadow"
                              >
                                ×
                              </button>
                              <span className="absolute bottom-1 right-1 px-1.5 py-0.5 rounded bg-blue-600/80 text-white text-[10px] font-bold">
                                جديدة
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-400 mb-1">
                        الوصف
                      </label>
                      <textarea
                        rows={3}
                        value={editForm.description}
                        onChange={(e) =>
                          setEditForm((prev) => ({ ...prev, description: e.target.value }))
                        }
                        className={`w-full px-3.5 py-2 rounded-2xl text-xs font-semibold border outline-none resize-none ${
                          darkMode
                            ? 'bg-slate-800 border-slate-700 text-white'
                            : 'bg-slate-50 border-slate-200 text-slate-800'
                        }`}
                      />
                    </div>

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={cancelEdit}
                        className={`px-4 py-2 rounded-xl text-xs font-bold border ${
                          darkMode
                            ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                            : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                        }`}
                      >
                        إلغاء
                      </button>
                      <button
                        type="submit"
                        disabled={savingId === prop.id}
                        className="px-4 py-2 rounded-xl text-xs font-black bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white"
                      >
                        {savingId === prop.id ? 'جاري الحفظ...' : 'حفظ التعديلات'}
                      </button>
                    </div>
                  </form>
                )}
              </article>
            );
          })}
        </div>
      )}

      {lightboxData && lightboxData.images?.[lightboxData.index] && (
        <div
          onClick={() => setLightboxData(null)}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative max-w-4xl w-full flex flex-col items-center gap-3"
          >
            <div className="w-full flex items-center justify-between text-white px-1">
              <span className="text-xs sm:text-sm font-black truncate">
                {lightboxData.title} ({lightboxData.index + 1} / {lightboxData.images.length})
              </span>
              <button
                type="button"
                onClick={() => setLightboxData(null)}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold"
              >
                إغلاق ✕
              </button>
            </div>

            <div className="relative w-full max-h-[78vh] flex items-center justify-center rounded-2xl overflow-hidden bg-black/50">
              <img
                src={lightboxData.images[lightboxData.index]}
                alt={`${lightboxData.title} - ${lightboxData.index + 1}`}
                className="max-h-[78vh] w-auto max-w-full object-contain"
              />

              {lightboxData.images.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxData((prev) => ({
                        ...prev,
                        index: (prev.index - 1 + prev.images.length) % prev.images.length,
                      }))
                    }
                    aria-label="السابقة"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 hover:bg-black/80 text-white font-bold text-lg flex items-center justify-center"
                  >
                    ›
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxData((prev) => ({
                        ...prev,
                        index: (prev.index + 1) % prev.images.length,
                      }))
                    }
                    aria-label="التالية"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-black/60 hover:bg-black/80 text-white font-bold text-lg flex items-center justify-center"
                  >
                    ‹
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MyProperties;