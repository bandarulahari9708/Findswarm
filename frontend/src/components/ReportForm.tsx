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
    <section
      aria-labelledby="report-form-heading"
      className="rounded-2xl border border-slate-700/80 bg-slate-900/85 p-4 backdrop-blur-md sm:p-5"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="report-form-heading"
            className="flex items-center gap-2 text-lg font-semibold text-white"
          >
            <Sparkles className="h-4 w-4 text-sky-400" aria-hidden="true" />
            Submit Campus Lost / Found Report
          </h2>
          <p className="mt-0.5 text-xs text-slate-300">
            Triggers Agent 1 (Vision) → Agent 2 (Matcher) → Agent 3 (Verification Gate)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fillQuickDemo('headphones')}
            className="min-h-[36px] rounded-lg border border-rose-400/40 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/25"
          >
            Demo: Lost Sony XM4
          </button>
          <button
            type="button"
            onClick={() => fillQuickDemo('calculator')}
            className="min-h-[36px] rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/25"
          >
            Demo: Found Wildcraft
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <fieldset>
          <legend className="sr-only">Report Type</legend>
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-700 bg-slate-950/90 p-1">
            <button
              type="button"
              aria-pressed={type === 'LOST'}
              onClick={() => setType('LOST')}
              className={`min-h-[40px] rounded-lg py-2 text-xs font-semibold transition sm:text-sm ${
                type === 'LOST'
                  ? 'bg-rose-600 text-white shadow'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              I LOST an Item
            </button>
            <button
              type="button"
              aria-pressed={type === 'FOUND'}
              onClick={() => setType('FOUND')}
              className={`min-h-[40px] rounded-lg py-2 text-xs font-semibold transition sm:text-sm ${
                type === 'FOUND'
                  ? 'bg-emerald-600 text-white shadow'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              I FOUND an Item
            </button>
          </div>
        </fieldset>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          <div>
            <label htmlFor="report-title" className="mb-1.5 block text-sm font-medium text-slate-200">
              Item Title *
            </label>
            <input
              id="report-title"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={
                type === 'LOST'
                  ? 'e.g., Black Sony WH-1000XM4 Headphones'
                  : 'e.g., Blue Wildcraft Backpack with Casio'
              }
              className="w-full rounded-xl border border-slate-600 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder-slate-400 focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="report-location"
              className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-200"
            >
              <MapPin className="h-4 w-4 text-sky-400" aria-hidden="true" />
              BESTIU Campus Location
            </label>
            <select
              id="report-location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full rounded-xl border border-slate-600 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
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
          <label
            htmlFor="report-description"
            className="mb-1.5 block text-sm font-medium text-slate-200"
          >
            Visual Details &amp; Context *
          </label>
          <textarea
            id="report-description"
            rows={3}
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Describe brand, colors, scratches, stickers, pouch, or contents..."
            className="w-full rounded-xl border border-slate-600 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder-slate-400 focus:border-sky-400 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2">
          <div>
            <label
              htmlFor="report-email"
              className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-200"
            >
              <Mail className="h-4 w-4 text-sky-400" aria-hidden="true" />
              Campus Email
            </label>
            <input
              id="report-email"
              type="email"
              value={contactEmail}
              onChange={(e) => setContactEmail(e.target.value)}
              placeholder="you@bestiu.edu.in"
              className="w-full rounded-xl border border-slate-600 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder-slate-400 focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="report-timestamp"
              className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-slate-200"
            >
              <Clock className="h-4 w-4 text-sky-400" aria-hidden="true" />
              Incident Timestamp
            </label>
            <input
              id="report-timestamp"
              type="datetime-local"
              value={timestamp}
              onChange={(e) => setTimestamp(e.target.value)}
              className="w-full rounded-xl border border-slate-600 bg-slate-950 px-3 py-2.5 text-sm text-white focus:border-sky-400 focus:outline-none"
            />
          </div>
        </div>

        {type === 'FOUND' && (
          <div>
            <label
              htmlFor="report-hidden-clue"
              className="mb-1.5 flex items-center gap-1.5 text-sm font-medium text-amber-200"
            >
              <Lock className="h-4 w-4" aria-hidden="true" />
              Optional Hidden Quiz Clue (for Anti-Fraud Verification)
            </label>
            <input
              id="report-hidden-clue"
              type="text"
              value={hiddenClue}
              onChange={(e) => setHiddenClue(e.target.value)}
              placeholder="e.g., Sticker name inside lid or exact item in front pocket"
              className="w-full rounded-xl border border-amber-500/40 bg-slate-950 px-3 py-2.5 text-sm text-white placeholder-slate-400 focus:border-amber-400 focus:outline-none"
            />
          </div>
        )}

        {/* Keyboard-accessible Photo Upload + Preview */}
        <div className="flex flex-col gap-3 rounded-xl border border-dashed border-slate-600 bg-slate-950/60 p-3.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-3">
            <label
              htmlFor="report-image"
              className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-lg border border-slate-600 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-100 transition hover:bg-slate-700 focus-within:ring-2 focus-within:ring-sky-400"
            >
              <Upload className="h-4 w-4 text-sky-300" aria-hidden="true" />
              <span>{imageFile ? 'Change Photo' : 'Upload Item Photo (Optional)'}</span>
              <input
                id="report-image"
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
            {previewUrl ? (
              <div className="flex items-center gap-2">
                <img
                  src={previewUrl}
                  alt={`Selected photo preview for ${title || imageFile?.name || 'campus item'}`}
                  className="h-10 w-10 rounded-lg border border-slate-600 object-cover"
                />
                <span className="max-w-[160px] truncate text-xs text-slate-200">
                  {imageFile?.name}
                </span>
                <button
                  type="button"
                  onClick={clearImage}
                  aria-label="Remove uploaded photo"
                  className="rounded-lg p-1.5 text-slate-300 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <span className="text-xs text-slate-300">
                Analyzed in memory for multimodal item matching
              </span>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-sky-500 to-indigo-600 px-5 py-2.5 text-sm font-semibold text-white shadow-lg shadow-sky-500/20 transition hover:from-sky-400 hover:to-indigo-500 disabled:opacity-50 sm:w-auto"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                Running 4-Agent Swarm...
              </>
            ) : (
              <>
                <Sparkles className="h-4 w-4" aria-hidden="true" />
                Dispatch FindSwarm AI
              </>
            )}
          </button>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-lg border border-rose-500/50 bg-rose-950/60 px-3.5 py-2.5 text-sm text-rose-100"
          >
            {error}
          </p>
        )}
      </form>
    </section>
  );
}
