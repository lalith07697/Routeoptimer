import { useState, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Hash, Camera, PenLine, CheckCircle, Loader2, Upload } from 'lucide-react';

interface DeliveryCompleteModalProps {
  orderId: string;
  orderNumber: string;
  customerName: string;
  hasOtp: boolean;
  onConfirm: (data: { otpCode?: string; photoUrl?: string; signature?: string }) => Promise<void>;
  onClose: () => void;
}

type Tab = 'otp' | 'photo' | 'signature';

export function DeliveryCompleteModal({
  orderId,
  orderNumber,
  customerName,
  hasOtp,
  onConfirm,
  onClose,
}: DeliveryCompleteModalProps) {
  const [tab, setTab] = useState<Tab>(hasOtp ? 'otp' : 'photo');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleOtpChange = (i: number, val: string) => {
    if (!/^\d*$/.test(val)) return;
    const next = [...otp];
    next[i] = val.slice(-1);
    setOtp(next);
    if (val && i < 5) otpRefs.current[i + 1]?.focus();
  };

  const handleOtpKeyDown = (i: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !otp[i] && i > 0) {
      otpRefs.current[i - 1]?.focus();
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setPhotoPreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const handleConfirm = async () => {
    setError('');
    setLoading(true);
    try {
      if (tab === 'otp') {
        const otpCode = otp.join('');
        if (otpCode.length !== 6) { setError('Please enter the 6-digit OTP'); setLoading(false); return; }
        await onConfirm({ otpCode });
      } else if (tab === 'photo') {
        if (!photoPreview) { setError('Please capture or upload a delivery photo'); setLoading(false); return; }
        await onConfirm({ photoUrl: photoPreview });
      } else {
        await onConfirm({});
      }
    } catch (err: any) {
      setError(err.message || 'Failed to complete delivery');
    } finally {
      setLoading(false);
    }
  };

  const tabs = [
    { id: 'otp' as Tab, label: 'OTP', icon: Hash },
    { id: 'photo' as Tab, label: 'Photo', icon: Camera },
    { id: 'signature' as Tab, label: 'Signature', icon: PenLine },
  ];

  return (
    <AnimatePresence>
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-end sm:items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 60 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 60 }}
          transition={{ type: 'spring', damping: 25, stiffness: 300 }}
          className="card w-full max-w-md"
        >
          {/* Header */}
          <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-slate-700">
            <div>
              <h3 className="font-bold text-slate-900 dark:text-white text-lg">Complete Delivery</h3>
              <p className="text-slate-500 text-sm mt-0.5">{orderNumber} · {customerName}</p>
            </div>
            <button
              onClick={onClose}
              className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center text-slate-400"
            >
              <X size={16} />
            </button>
          </div>

          {/* Tab Switcher */}
          <div className="flex gap-1 p-4 pb-0">
            {tabs.map((t) => (
              <button
                key={t.id}
                onClick={() => { setTab(t.id); setError(''); }}
                className={`flex-1 flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl text-sm font-medium transition-all ${
                  tab === t.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <t.icon size={14} />
                {t.label}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          <div className="p-5 space-y-4">
            {tab === 'otp' && (
              <div>
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-4 text-center">
                  Ask the customer for their 6-digit OTP
                </p>
                <div className="flex gap-2 justify-center">
                  {otp.map((digit, i) => (
                    <input
                      key={i}
                      ref={(el) => { otpRefs.current[i] = el; }}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handleOtpChange(i, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(i, e)}
                      className="w-11 h-14 text-center text-2xl font-bold rounded-xl border-2 border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 transition-all"
                    />
                  ))}
                </div>
              </div>
            )}

            {tab === 'photo' && (
              <div>
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-4 text-center">
                  Take or upload a photo as delivery proof
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={handlePhotoUpload}
                />
                {photoPreview ? (
                  <div className="relative rounded-xl overflow-hidden">
                    <img src={photoPreview} alt="Delivery proof" className="w-full h-40 object-cover" />
                    <button
                      onClick={() => setPhotoPreview(null)}
                      className="absolute top-2 right-2 w-7 h-7 bg-black/50 rounded-full flex items-center justify-center text-white"
                    >
                      <X size={12} />
                    </button>
                  </div>
                ) : (
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full h-36 rounded-xl border-2 border-dashed border-slate-200 dark:border-slate-600 flex flex-col items-center justify-center gap-3 hover:border-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/10 transition-all group"
                  >
                    <Upload size={24} className="text-slate-400 group-hover:text-blue-500 transition-colors" />
                    <span className="text-sm text-slate-500 group-hover:text-blue-600 dark:group-hover:text-blue-400">
                      Tap to take or upload photo
                    </span>
                  </button>
                )}
              </div>
            )}

            {tab === 'signature' && (
              <div className="text-center py-4">
                <p className="text-sm text-slate-600 dark:text-slate-400 mb-4">
                  Confirm delivery without verification
                </p>
                <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800">
                  <p className="text-amber-800 dark:text-amber-300 text-sm font-medium">
                    ⚠️ Confirming without proof. Use only if customer is not available.
                  </p>
                </div>
              </div>
            )}

            {error && (
              <motion.p
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="text-red-500 text-sm text-center"
              >
                {error}
              </motion.p>
            )}

            <div className="flex gap-3 pt-2">
              <button
                onClick={onClose}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
              >
                Cancel
              </button>
              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={handleConfirm}
                disabled={loading}
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold flex items-center justify-center gap-2 disabled:opacity-60 transition-colors"
              >
                {loading ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <CheckCircle size={16} />
                )}
                {loading ? 'Confirming...' : 'Confirm Delivery'}
              </motion.button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
