'use client';

import React, { useState } from 'react';
import { Upload, Sparkles, MapPin, Mail, Clock, Lock, Loader2, X } from 'lucide-react';
import type { ItemType } from '@/types/findswarm';

const DEFAULT_LOCATIONS = [
  'Central Library 2nd Floor',
  'Main Cafeteria',
  'CSE Lab Block B',
  'Auditorium Lobby',
  'Sports Complex',
  'Main Gate Security Desk',
];

interface ReportFormProps {
  campusLocations: string[];
  onSubmitReport: (formData: FormData) => Promise<boolean>;
  isSubmitting: boolean;
  defaultEmail?: string;
}

export default function ReportForm({
  campusLocations,
  onSubmitReport,
  isSubmitting,
  defaultEmail = '',
}: ReportFormProps) {
  const locationOptions = campusLocations.length > 0 ? campusLocations : DEFAULT_LOCATIONS;
  const [type, setType] = useState<ItemType>('LOST');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState(locationOptions[0]);
  const [contactEmail, setContactEmail] = useState(defaultEmail);
  const [hiddenClue, setHiddenClue] = useState('');
  const [timestamp, setTimestamp] = useState(() => {
    const now = new Date();
    now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
    return now.toISOString().slice(0, 16);
  });
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    setImageFile(file);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(file ? URL.createObjectURL(file) : null);
  };

  const clearImage = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setImageFile(null);
    setPreviewUrl(null);
  };

  const fillQuickDemo = (preset: 'headphones' | 'calculator') => {
    if (preset === 'headphones') {
      setType('LOST');
      setTitle('Lost Matte Black Sony WH-1000XM4 Headphones');
      setDescription(
        'Left my matte black Sony wireless ANC headphones on Central Library 2nd Floor near the quiet study carrels. Small silver scratch on the left earcup, stored in a dark grey zip pouch with an AUX cable.'
      );
      setLocation('Central Library 2nd Floor');
      setContactEmail('meera.iyer@bestiu.edu.in');
    } else {
      setType('FOUND');
      setTitle('Found Blue Wildcraft Bag with Casio Calculator');
      setDescription(
        'Found a royal blue Wildcraft backpack in CSE Lab Block B near Lab 204. Contains a Casio fx-991EX calculator and yellow OS & DBMS notebook with an orange CSE keychain tag.'
      );
      setLocation('CSE Lab Block B');
      setContactEmail('lab.assistant@bestiu.edu.in');
      setHiddenClue('Orange CSE keychain tag on side zipper and yellow OS & DBMS notebook inside');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!title.trim() || !description.trim()) {
      setError('Please enter both an item title and description.');
      return;
    }

    const parsedDate = timestamp ? new Date(timestamp) : new Date();
    const safeIso = Number.isNaN(parsedDate.getTime())
      ? new Date().toISOString()
      : parsedDate.toISOString();

    const fd = new FormData();
    fd.append('type', type);
    fd.append('title', title.trim());
    fd.append('description', description.trim());
    fd.append('location', location);
    fd.append('timestamp', safeIso);
    fd.append('contactEmail', contactEmail.trim() || 'student@bestiu.edu.in');
    if (hiddenClue.trim()) {
      fd.append('hiddenClue', hiddenClue.trim());
    }
    if (imageFile) {
      fd.append('image', imageFile);
    }

    const ok = await onSubmitReport(fd);
    if (ok) {
      setTitle('');
      setDescription('');
      setHiddenClue('');
      clearImage();
    }
  };

  return (
    <div className="rounded-2xl border border-slate-800/80 bg-slate-900/75 p-5 backdrop-blur-md">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 text-base font-semibold text-white">
            <Sparkles className="h-4 w-4 text-sky-400" />
            Submit Campus Lost / Found Report
          </h2>
          <p className="text-xs text-slate-400">
            Triggers Agent 1 (Vision) → Agent 2 (Matcher) → Agent 3 (Verification Gate)
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => fillQuickDemo('headphones')}
            className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-medium text-rose-300 hover:bg-rose-500/20"
          >
            Demo: Lost Sony XM4
          </button>
          <button
            type="button"
            onClick={() => fillQuickDemo('calculator')}
            className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20"
          >
            Demo: Found Wildcraft
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        {/* LOST / FOUND Toggle */}
        <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-950/80 p-1 border border-slate-800">
          <button
            type="button"
            onClick={() => setType('LOST')}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              type === 'LOST'
                ? 'bg-rose-600 text-white shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            I LOST an Item
          </button>
          <button
            type="button"
            onClick={() => setType('FOUND')}
            className={`rounded-lg py-2 text-xs font-semibold transition ${
              type === 'FOUND'
                ? 'bg-emerald-600 text-white shadow'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            I FOUND an Item
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Item Title *</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                type === 'LOST'
                  ? 'e.g., Black Sony WH-1000XM4 Headphones'
                  : 'e.g., Blue Wildcraft Backpack with Casio'
              }
              className="w-full rounded-xl border border-slate-700/80 bg-slate-950/70 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1 text-xs font-medium text-slate-300">
              <MapPin className="h-3.5 w-3.5 text-sky-400" />
              BESTIU Campus Location
            </label>
            <select
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full rounded-xl border border-slate-700/80 bg-slate-950/70 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
            >
              {locationOptions.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-300">
            Visual Details & Context *
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe brand, colors, scratches, stickers, pouch, or contents..."
            className="w-full rounded-xl border border-slate-700/80 bg-slate-950/70 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div>
            <label className="mb-1 flex items-center gap-1 text-xs font-medium text-slate-300">
              <Mail className="h-3.5 w-3.5 text-sky-400" />
              Campus Email
            </label>
            <input
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="you@bestiu.edu.in"
              className="w-full rounded-xl border border-slate-700/80 bg-slate-950/70 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="mb-1 flex items-center gap-1 text-xs font-medium text-slate-300">
              <Clock className="h-3.5 w-3.5 text-sky-400" />
              Incident Timestamp
            </label>
            <input
              type="datetime-local"
              value={timestamp}
              onChange={(e) => setTimestamp(e.target.value)}
              className="w-full rounded-xl border border-slate-700/80 bg-slate-950/70 px-3 py-2 text-sm text-white focus:border-sky-500 focus:outline-none"
            />
          </div>
        </div>

        {type === 'FOUND' && (
          <div>
            <label className="mb-1 flex items-center gap-1 text-xs font-medium text-amber-300">
              <Lock className="h-3.5 w-3.5" />
              Optional Hidden Quiz Clue (for Agent 3 Anti-Fraud Verification)
            </label>
            <input
              type="text"
              value={hiddenClue}
              onChange={(e) => setHiddenClue(e.target.value)}
              placeholder="e.g., Sticker name inside lid or exact item in front pocket"
              className="w-full rounded-xl border border-amber-500/30 bg-slate-950/70 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>
        )}

        {/* Photo upload + preview */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-slate-700 bg-slate-950/50 p-3">
          <div className="flex items-center gap-3">
            <label className="flex cursor-pointer items-center gap-2 rounded-lg bg-slate-800 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-700">
              <Upload className="h-3.5 w-3.5 text-sky-400" />
              {imageFile ? 'Change Photo' : 'Upload Item Photo (Optional)'}
              <input
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
            </label>
            {previewUrl ? (
              <div className="flex items-center gap-2">
                <img
                  src={previewUrl}
                  alt="Preview"
                  className="h-10 w-10 rounded-lg border border-slate-700 object-cover"
                />
                <span className="max-w-[160px] truncate text-xs text-slate-300">
                  {imageFile?.name}
                </span>
                <button
                  type="button"
                  onClick={clearImage}
                  className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : (
              <span className="text-xs text-slate-500">
                Converted to Base64 in memory for Gemini 2.5 Flash vision analysis
              </span>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 px-5 py-2.5 text-xs font-semibold text-white shadow-lg shadow-sky-500/20 transition hover:from-sky-400 hover:to-indigo-500 disabled:opacity-50"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Running 4-Agent Swarm...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" />
                Dispatch FindSwarm AI
              </>
            )}
          </button>
        </div>

        {error && (
          <p className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
            {error}
          </p>
        )}
      </form>
    </div>
  );
}
