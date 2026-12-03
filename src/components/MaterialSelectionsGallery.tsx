import { useState } from 'react';
import type { SelectionImage } from '../api/db';
import { Image as ImageIcon, Tag, X, ZoomIn } from 'lucide-react';

interface MaterialSelectionsGalleryProps {
  images?: SelectionImage[];
  materialCode?: string;
  selectionNotes?: string;
  title?: string;
  compact?: boolean;
}

export function MaterialSelectionsGallery({
  images = [],
  materialCode,
  selectionNotes,
  title = 'Selected Materials & Photos',
  compact = false,
}: MaterialSelectionsGalleryProps) {
  const [previewImg, setPreviewImg] = useState<SelectionImage | null>(null);

  const hasContent = images.length > 0 || Boolean(materialCode) || Boolean(selectionNotes);
  if (!hasContent) {
    return null;
  }

  return (
    <>
      <div className={`bg-card rounded-2xl border border-border shadow-sm ${compact ? 'p-4' : 'p-6'}`}>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3 className={`font-semibold text-foreground flex items-center gap-2 ${compact ? 'text-sm' : 'text-lg'}`}>
            <ImageIcon className="w-4 h-4 text-primary shrink-0" />
            {title}
          </h3>
          {materialCode && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-mono font-semibold">
              <Tag className="w-3 h-3" />
              {materialCode}
            </span>
          )}
        </div>

        {selectionNotes && (
          <p className="text-sm text-muted whitespace-pre-wrap bg-background/70 border border-border/70 rounded-xl p-3 mb-4">
            {selectionNotes}
          </p>
        )}

        {images.length > 0 && (
          <div className={`grid gap-3 ${compact ? 'grid-cols-2' : 'grid-cols-2 sm:grid-cols-3'}`}>
            {images.map((img, idx) => (
              <div
                key={img.id || idx}
                onClick={() => setPreviewImg(img)}
                className="group relative rounded-xl border border-border overflow-hidden bg-background cursor-pointer hover:border-primary/50 transition-all"
              >
                <div className={`${compact ? 'h-24' : 'h-32'} overflow-hidden bg-secondary/30`}>
                  <img
                    src={img.url}
                    alt={img.code || `Material ${idx + 1}`}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="absolute top-2 right-2 w-6 h-6 rounded-full bg-black/50 text-white flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                  <ZoomIn className="w-3.5 h-3.5" />
                </div>
                {(img.code || img.description) && (
                  <div className="p-2 text-xs space-y-0.5">
                    {img.code && <p className="font-mono font-semibold text-primary truncate">{img.code}</p>}
                    {img.description && <p className="text-muted line-clamp-2">{img.description}</p>}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Fullscreen Image Lightbox */}
      {previewImg && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewImg(null)}
        >
          <div
            className="bg-card rounded-2xl max-w-2xl w-full overflow-hidden shadow-2xl border border-border"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-border">
              <div>
                {previewImg.code && (
                  <span className="text-xs font-mono font-semibold text-primary bg-primary/10 px-2 py-0.5 rounded mr-2">
                    {previewImg.code}
                  </span>
                )}
                <span className="text-sm font-medium text-foreground">
                  {previewImg.description || 'Material Selection'}
                </span>
              </div>
              <button
                onClick={() => setPreviewImg(null)}
                className="p-1.5 rounded-full hover:bg-secondary text-muted hover:text-foreground"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="bg-black/90 flex items-center justify-center max-h-[75vh]">
              <img
                src={previewImg.url}
                alt={previewImg.code || 'Material preview'}
                className="max-h-[75vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
