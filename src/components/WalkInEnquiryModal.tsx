import { useState, useEffect } from 'react';
import { X, Upload, ImagePlus, Trash2, Store } from 'lucide-react';
import { createSalesEnquiry, getPublicServices } from '../api/services';
import type { PublicService, SelectionImage, ShopName } from '../api/db';
import { SelectInput } from './ui/SelectInput';
import { compressImageFile } from '../lib/imageUtils';
import { getDefaultShopForCreation, getStoredUser } from '../lib/auth';

interface WalkInEnquiryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export function WalkInEnquiryModal({ isOpen, onClose, onSuccess }: WalkInEnquiryModalProps) {
  const currentUser = getStoredUser();
  const canPickShop = currentUser?.role === 'Superadmin';

  const [services, setServices] = useState<PublicService[]>([]);
  const [shop, setShop] = useState<ShopName>(() => getDefaultShopForCreation(currentUser));
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');
  const [category, setCategory] = useState('');
  const [projectName, setProjectName] = useState('');
  const [projectNameEdited, setProjectNameEdited] = useState(false);
  const [budget, setBudget] = useState<string>('');
  const [materialCode, setMaterialCode] = useState('');
  const [selectionNotes, setSelectionNotes] = useState('');
  const [images, setImages] = useState<SelectionImage[]>([]);
  const [uploadingImages, setUploadingImages] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      getPublicServices().then(setServices).catch(() => {});
      setShop(getDefaultShopForCreation(currentUser));
    }
  }, [isOpen]);

  useEffect(() => {
    if (!projectNameEdited && (customerName || category)) {
      const parts = [category, customerName].filter(Boolean);
      setProjectName(parts.join(' - '));
    }
  }, [customerName, category, projectNameEdited]);

  if (!isOpen) return null;

  const handleImageFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadingImages(true);
    setError('');
    try {
      const compressed = await Promise.all(
        files.map(async (file, idx) => ({
          id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          url: await compressImageFile(file),
          code: materialCode || '',
          description: '',
        }))
      );
      setImages((prev) => [...prev, ...compressed]);
    } catch (err) {
      console.error(err);
      setError('Could not process one or more image files.');
    } finally {
      setUploadingImages(false);
      e.target.value = '';
    }
  };

  const updateImageField = (id: string, field: 'code' | 'description', value: string) => {
    setImages((prev) => prev.map((img) => (img.id === id ? { ...img, [field]: value } : img)));
  };

  const removeImage = (id: string) => {
    setImages((prev) => prev.filter((img) => img.id !== id));
  };

  const resetForm = () => {
    setCustomerName('');
    setCustomerPhone('');
    setCustomerAddress('');
    setCategory('');
    setProjectName('');
    setProjectNameEdited(false);
    setBudget('');
    setMaterialCode('');
    setSelectionNotes('');
    setImages([]);
    setError('');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!customerName.trim() || !customerPhone.trim() || !category) {
      setError('Please enter customer name, phone number, and service category.');
      return;
    }
    if (!/^\d{10}$/.test(customerPhone.trim())) {
      setError('Mobile number must be exactly 10 digits.');
      return;
    }

    setSubmitting(true);
    try {
      await createSalesEnquiry({
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        customerAddress: customerAddress.trim(),
        shop,
        category,
        projectName: projectName.trim() || `${category} - ${customerName.trim()}`,
        budget: Number(budget) || 0,
        materialCode: materialCode.trim(),
        selectionNotes: selectionNotes.trim(),
        selectionImages: images,
        salesPersonName: currentUser?.name || '',
      });
      resetForm();
      onSuccess();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create enquiry.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 p-4 overflow-y-auto">
      <div className="min-h-full flex items-center justify-center py-6">
        <div className="bg-card w-full max-w-2xl rounded-2xl shadow-xl border border-border flex flex-col">
          <div className="flex justify-between items-center p-6 border-b border-border">
            <div>
              <h2 className="text-xl font-bold text-foreground">Add Walk-In Enquiry</h2>
              <p className="text-xs text-muted mt-0.5">
                Record customer details, fabric/material codes, notes, and selected material photos into Projects Enquiry.
              </p>
            </div>
            <button
              onClick={onClose}
              className="text-muted hover:text-foreground transition-colors p-1 rounded-md hover:bg-secondary"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
            {error && (
              <div className="p-3 bg-destructive/10 border border-destructive/20 rounded-lg text-sm text-destructive">
                {error}
              </div>
            )}

            <form id="walkin-enquiry-form" onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-muted mb-1">Shop</label>
                  {canPickShop ? (
                    <SelectInput value={shop} onChange={(e) => setShop(e.target.value as ShopName)}>
                      <option value="Weaves">Weaves</option>
                      <option value="CFC">CFC</option>
                    </SelectInput>
                  ) : (
                    <div className="px-3 py-2 bg-secondary/40 border border-border rounded-md text-sm font-medium text-foreground flex items-center gap-2">
                      <Store className="w-4 h-4 text-primary" />
                      {shop}
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium text-muted mb-1">Customer Name *</label>
                  <input
                    required
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary/20 text-foreground text-sm"
                    placeholder="e.g. Meera Krishnan"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-muted mb-1">Mobile Number (10 digits) *</label>
                  <input
                    required
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    minLength={10}
                    pattern="\d{10}"
                    title="Mobile number must be exactly 10 digits"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    className="w-full px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary/20 text-foreground text-sm"
                    placeholder="10-digit mobile number"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-muted mb-1">Service / Category *</label>
                  <SelectInput
                    required
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    <option value="">Select service...</option>
                    {services.map((s) => (
                      <option key={s.id} value={s.title}>
                        {s.title}
                      </option>
                    ))}
                    <option value="Curtains & Drapery">Curtains &amp; Drapery</option>
                    <option value="Upholstery & Blinds">Upholstery &amp; Blinds</option>
                  </SelectInput>
                </div>
                <div>
                  <label className="block text-sm font-medium text-muted mb-1">Enquiry / Project Title</label>
                  <input
                    type="text"
                    value={projectName}
                    onChange={(e) => {
                      setProjectName(e.target.value);
                      setProjectNameEdited(true);
                    }}
                    className="w-full px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary/20 text-foreground text-sm"
                    placeholder="Auto-filled from service & customer"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-muted mb-1">
                    Site Address <span className="text-xs font-normal">(optional at walk-in)</span>
                  </label>
                  <input
                    type="text"
                    value={customerAddress}
                    onChange={(e) => setCustomerAddress(e.target.value)}
                    className="w-full px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary/20 text-foreground text-sm"
                    placeholder="Leave blank if customer will provide later or at billing"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-muted mb-1">Est. Budget (₹)</label>
                  <input
                    type="number"
                    min="0"
                    step="1000"
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                    className="w-full px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary/20 text-foreground text-sm"
                    placeholder="0"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-muted mb-1">Material / Fabric Code</label>
                  <input
                    type="text"
                    value={materialCode}
                    onChange={(e) => setMaterialCode(e.target.value)}
                    className="w-full px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary/20 text-foreground text-sm font-mono"
                    placeholder="e.g. FAB-LIN-204"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-muted mb-1">
                    Material Description &amp; Notes
                  </label>
                  <textarea
                    value={selectionNotes}
                    onChange={(e) => setSelectionNotes(e.target.value)}
                    className="w-full px-3 py-2 bg-background border border-border rounded-md focus:outline-none focus:ring-2 focus:ring-primary/20 text-foreground text-sm h-20 resize-y"
                    placeholder="Curtain pleat style, fabric texture, room measurements, shade notes..."
                  />
                </div>
              </div>

              {/* Multi-image upload */}
              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between">
                  <label className="block text-sm font-medium text-foreground">
                    Selected Fabric / Material Photos ({images.length})
                  </label>
                  <label className="inline-flex items-center gap-2 px-3 py-1.5 bg-primary/10 text-primary hover:bg-primary/20 rounded-lg text-xs font-semibold cursor-pointer transition-colors">
                    <ImagePlus className="w-4 h-4" />
                    {uploadingImages ? 'Processing...' : 'Upload Images'}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleImageFiles}
                      className="hidden"
                    />
                  </label>
                </div>

                {images.length === 0 ? (
                  <label className="border-2 border-dashed border-border rounded-xl p-6 flex flex-col items-center justify-center text-center cursor-pointer hover:border-primary/40 hover:bg-secondary/20 transition-colors">
                    <Upload className="w-7 h-7 text-muted mb-2" />
                    <p className="text-sm font-medium text-foreground">Click to upload one or more material images</p>
                    <p className="text-xs text-muted mt-0.5">
                      Swatches, curtain fabrics, veneers, laminates selected by the walk-in customer
                    </p>
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={handleImageFiles}
                      className="hidden"
                    />
                  </label>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {images.map((img, index) => (
                      <div
                        key={img.id}
                        className="flex gap-3 p-2.5 bg-background border border-border rounded-xl items-start"
                      >
                        <img
                          src={img.url}
                          alt={img.code || `Selection ${index + 1}`}
                          className="w-20 h-20 object-cover rounded-lg border border-border shrink-0"
                        />
                        <div className="flex-1 space-y-1.5 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <input
                              type="text"
                              value={img.code || ''}
                              onChange={(e) => updateImageField(img.id, 'code', e.target.value)}
                              placeholder="Material code"
                              className="w-full px-2 py-1 bg-card border border-border rounded text-xs font-mono focus:outline-none focus:border-primary"
                            />
                            <button
                              type="button"
                              onClick={() => removeImage(img.id)}
                              className="text-muted hover:text-destructive p-1"
                              title="Remove image"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <input
                            type="text"
                            value={img.description || ''}
                            onChange={(e) => updateImageField(img.id, 'description', e.target.value)}
                            placeholder="Room / finish note..."
                            className="w-full px-2 py-1 bg-card border border-border rounded text-xs focus:outline-none focus:border-primary"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </form>
          </div>

          <div className="p-6 border-t border-border bg-secondary/20 rounded-b-2xl flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-muted hover:text-foreground transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              form="walkin-enquiry-form"
              disabled={submitting || uploadingImages}
              className="px-6 py-2 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:bg-primary/90 transition-colors shadow-sm disabled:opacity-50"
            >
              {submitting ? 'Saving Enquiry...' : 'Add to Projects Enquiry'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
