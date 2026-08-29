import React, { useRef } from 'react';
import { Camera, Send, X, Image as ImageIcon, Sparkles, Loader2 } from 'lucide-react';

interface ExpertQueryComposerProps {
  inputText: string;
  onInputChange: (text: string) => void;
  onSubmit: () => void;
  selectedImage: string | null;
  imageFileName: string | null;
  onImageSelect: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveImage: () => void;
  isQuerying?: boolean;
  placeholder?: string;
}

export const ExpertQueryComposer: React.FC<ExpertQueryComposerProps> = ({
  inputText,
  onInputChange,
  onSubmit,
  selectedImage,
  imageFileName,
  onImageSelect,
  onRemoveImage,
  isQuerying = false,
  placeholder = 'Digite modelo, erro, peça ou sintoma...'
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      onSubmit();
    }
  };

  return (
    <div className="w-full bg-[#18191D] border-t border-zinc-800 p-2.5 sm:p-4 shrink-0 shadow-2xl safe-bottom">
      <div className="max-w-4xl mx-auto space-y-2">
        {/* Selected Image Preview Box */}
        {selectedImage && (
          <div className="flex items-center justify-between gap-3 p-2 bg-zinc-900 border border-indigo-500/40 rounded-xl">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-12 h-12 rounded-lg bg-black overflow-hidden border border-zinc-700 shrink-0">
                <img
                  src={selectedImage}
                  alt="Anexo de bancada"
                  className="w-full h-full object-contain"
                />
              </div>
              <div className="min-w-0">
                <span className="text-[10px] font-black uppercase text-indigo-400 block tracking-wider">
                  Foto para análise de bancada:
                </span>
                <p className="text-xs text-zinc-200 truncate font-mono">
                  {imageFileName || 'foto_bancada.jpg'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-2 py-1 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded-lg text-[11px] font-bold transition-colors cursor-pointer"
              >
                Trocar
              </button>
              <button
                type="button"
                onClick={onRemoveImage}
                className="p-1.5 bg-rose-950/60 hover:bg-rose-900 text-rose-300 rounded-lg transition-colors cursor-pointer"
                title="Remover foto"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Query Input Container */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit();
          }}
          className="flex items-end gap-1.5 sm:gap-2 bg-zinc-950/90 border border-zinc-700/80 focus-within:border-indigo-500 rounded-2xl p-1.5 sm:p-2 transition-all shadow-inner"
        >
          {/* Hidden File Input for Camera/Gallery */}
          <input
            type="file"
            ref={fileInputRef}
            onChange={onImageSelect}
            accept="image/png, image/jpeg, image/webp"
            className="hidden"
          />

          {/* Photo Button */}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={`p-2.5 sm:p-3 rounded-xl transition-all flex items-center justify-center cursor-pointer min-h-[44px] min-w-[44px] shrink-0 ${
              selectedImage
                ? 'bg-indigo-600/30 text-indigo-300 border border-indigo-500/50'
                : 'bg-zinc-900/90 hover:bg-zinc-800 text-zinc-400 hover:text-white border border-zinc-800'
            }`}
            title="Anexar foto de placa, etiqueta ou esquema"
          >
            <Camera className="w-5 h-5" />
          </button>

          {/* Text Area */}
          <textarea
            ref={textareaRef}
            value={inputText}
            onChange={(e) => onInputChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={placeholder}
            rows={1}
            className="flex-1 bg-transparent border-0 focus:ring-0 text-zinc-100 placeholder:text-zinc-500 text-xs sm:text-sm py-2 px-1 resize-none focus:outline-hidden max-h-32 min-h-[40px] leading-relaxed"
          />

          {/* Send Action Button */}
          <button
            type="submit"
            disabled={isQuerying || (!inputText.trim() && !selectedImage)}
            className="px-3.5 sm:px-4 py-2.5 bg-gradient-to-r from-indigo-600 to-blue-600 hover:from-indigo-500 hover:to-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-extrabold text-xs sm:text-sm rounded-xl flex items-center justify-center gap-1.5 shadow-md shadow-indigo-600/30 transition-all cursor-pointer min-h-[44px] shrink-0 active:scale-95"
          >
            {isQuerying ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span className="hidden sm:inline">Analisando</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span className="hidden sm:inline">Consultar</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
