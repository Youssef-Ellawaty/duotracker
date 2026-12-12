import React, { useState } from 'react';
import { KeyRound, AlertCircle, Zap, ArrowRight, Check } from 'lucide-react';
import { TrackType, UserProfile } from '../types';
import { PRESET_USERS } from '../utils/storage';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  userProfile: UserProfile;
  onSaveProfile: (updatedProfile: UserProfile) => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  onClose,
  userProfile,
  onSaveProfile,
}) => {
  const [selectedAccount, setSelectedAccount] = useState<'EMY' | 'YOUSSEF'>(
    userProfile.name.toLowerCase().includes('youssef') ? 'YOUSSEF' : 'EMY'
  );
  const [pinInput, setPinInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [selectedTrack, setSelectedTrack] = useState<TrackType>(
    userProfile.track || (userProfile.name.toLowerCase().includes('youssef') ? 'SCI_MATH' : 'SCI_BIO')
  );

  if (!isOpen) return null;

  const handleSelectAccount = (acc: 'EMY' | 'YOUSSEF') => {
    setSelectedAccount(acc);
    setSelectedTrack(acc === 'EMY' ? 'SCI_BIO' : 'SCI_MATH');
    setErrorMsg('');
  };

  const handleLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (pinInput.trim() !== '132026' && pinInput.trim() !== '123456') {
      setErrorMsg('كلمة المرور غير صحيحة');
      return;
    }

    const preset = PRESET_USERS[selectedAccount];
    const updatedProfile: UserProfile = {
      ...preset,
      track: selectedTrack,
      partnerTrack: selectedAccount === 'EMY' ? 'SCI_MATH' : 'SCI_BIO',
      isLoggedIn: true,
    };

    onSaveProfile(updatedProfile);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#05080f]/92 overflow-y-auto">
      <div className="relative w-full max-w-md glass-panel rounded-3xl p-6 sm:p-8 my-auto">
        {/* Header Brand */}
        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-400 via-teal-500 to-emerald-600 mx-auto mb-3 flex items-center justify-center shadow-lg shadow-emerald-500/20">
            <Zap className="w-6 h-6 text-slate-950 fill-slate-950" />
          </div>

          <h1 className="text-2xl font-extrabold text-white tracking-tight font-['Outfit']">
            Duo<span className="text-emerald-400">Tracker</span>
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            اختر حسابك وادخل كلمة المرور للمتابعة
          </p>
        </div>

        <form onSubmit={handleLoginSubmit} className="space-y-5">
          {/* Account Selector */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-2.5 text-center">
              اختر الحساب
            </label>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => handleSelectAccount('EMY')}
                className={`relative p-4 rounded-2xl border text-center transition-all duration-150 flex flex-col items-center gap-2 cursor-pointer ${
                  selectedAccount === 'EMY'
                    ? 'bg-emerald-500/12 border-emerald-500/70 text-white'
                    : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center font-extrabold text-sm font-['Outfit'] ${
                    selectedAccount === 'EMY'
                      ? 'bg-emerald-400 text-slate-950'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  EA
                </div>
                <div>
                  <div className="text-sm font-bold text-white">Emy Ahmed</div>
                  <div className="text-[11px] text-emerald-400 mt-0.5">إيمي أحمد</div>
                </div>
                {selectedAccount === 'EMY' && (
                  <span className="absolute top-2.5 right-2.5 w-4.5 h-4.5 rounded-full bg-emerald-400 text-slate-950 flex items-center justify-center">
                    <Check className="w-3 h-3 stroke-[3]" />
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleSelectAccount('YOUSSEF')}
                className={`relative p-4 rounded-2xl border text-center transition-all duration-150 flex flex-col items-center gap-2 cursor-pointer ${
                  selectedAccount === 'YOUSSEF'
                    ? 'bg-violet-500/12 border-violet-500/70 text-white'
                    : 'bg-slate-950/70 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                <div
                  className={`w-11 h-11 rounded-xl flex items-center justify-center font-extrabold text-sm font-['Outfit'] ${
                    selectedAccount === 'YOUSSEF'
                      ? 'bg-violet-500 text-white'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  YE
                </div>
                <div>
                  <div className="text-sm font-bold text-white">Youssef Ellawaty</div>
                  <div className="text-[11px] text-violet-400 mt-0.5">يوسف اللواتي</div>
                </div>
                {selectedAccount === 'YOUSSEF' && (
                  <span className="absolute top-2.5 right-2.5 w-4.5 h-4.5 rounded-full bg-violet-500 text-white flex items-center justify-center">
                    <Check className="w-3 h-3 stroke-[3]" />
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* PIN Input */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-2">
              كلمة المرور (PIN)
            </label>
            <div className="relative">
              <input
                type="password"
                required
                maxLength={6}
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value);
                  if (errorMsg) setErrorMsg('');
                }}
                placeholder="ادخل كلمة المرور"
                className="w-full px-4 py-3 rounded-xl bg-slate-950 border border-slate-800 text-white text-center text-base font-mono tracking-widest focus:outline-none focus:border-emerald-500 transition-colors placeholder:text-slate-600 placeholder:tracking-normal placeholder:text-xs"
              />
              <KeyRound className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {errorMsg && (
              <div className="mt-2.5 p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2 justify-center">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}
          </div>

          {/* Track Toggle */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-2">
              الشعبة الدراسية
            </label>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-950 border border-slate-800">
              <button
                type="button"
                onClick={() => setSelectedTrack('SCI_MATH')}
                className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  selectedTrack === 'SCI_MATH'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                علمي رياضة
              </button>
              <button
                type="button"
                onClick={() => setSelectedTrack('SCI_BIO')}
                className={`py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  selectedTrack === 'SCI_BIO'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                علمي علوم
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="w-full py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-extrabold text-sm transition-colors flex items-center justify-center gap-2 group cursor-pointer active:scale-[0.99]"
          >
            <span>تسجيل الدخول</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
          </button>
        </form>
      </div>
    </div>
  );
};
