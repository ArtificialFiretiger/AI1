import { useEffect, useMemo, useRef, useState } from 'react';
import { FolderOpen, Link2, Play, RotateCcw, Search, Trash2, Upload, X } from 'lucide-react';
import {
  SAMPLE_FOLDERS,
  SAMPLE_LIBRARY,
  getDefaultFolderForChannel,
} from '../data/sampleLibrary.js';
import { drumEngine } from '../audio/synthEngine.js';

export default function SampleBrowserModal({
  isOpen,
  channel,
  currentSampleName,
  uploadedSamples = [],
  onClose,
  onSelectFolderSample,
  onSelectUploadedSample,
  onDeleteUploadedSample,
  onUploadFile,
  onSlurpUrl,
  onClearSample,
}) {
  const [mode, setMode] = useState('folders');
  const [selectedFolder, setSelectedFolder] = useState('all');
  const [query, setQuery] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [urlName, setUrlName] = useState('');
  const [busyId, setBusyId] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const currentSampleNameRef = useRef(currentSampleName);
  const uploadedSamplesRef = useRef(uploadedSamples);
  currentSampleNameRef.current = currentSampleName;
  uploadedSamplesRef.current = uploadedSamples;

  useEffect(() => {
    if (isOpen && channel) {
      setMode('folders');
      const activeName = currentSampleNameRef.current;
      const activeIsUploaded =
        activeName &&
        uploadedSamplesRef.current.some((s) => s.fileName === activeName);
      setSelectedFolder(
        activeIsUploaded
          ? 'uploaded'
          : getDefaultFolderForChannel(channel.id, SAMPLE_FOLDERS)
      );
      setQuery('');
      setUrlInput('');
      setUrlName('');
      setErrorMsg('');
      setBusyId(null);
    }
  }, [isOpen, channel]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const allSamples = useMemo(
    () => [...uploadedSamples, ...SAMPLE_LIBRARY],
    [uploadedSamples]
  );

  const folders = useMemo(() => {
    if (uploadedSamples.length === 0) return SAMPLE_FOLDERS;
    return [
      { id: 'uploaded', label: 'Uploaded', count: uploadedSamples.length },
      ...SAMPLE_FOLDERS,
    ];
  }, [uploadedSamples.length]);

  const filteredSamples = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allSamples.filter((item) => {
      if (selectedFolder !== 'all' && item.folder !== selectedFolder) return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.folderLabel.toLowerCase().includes(q) &&
        !item.fileName.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [allSamples, selectedFolder, query]);

  if (!isOpen || !channel) return null;

  const handlePreview = async (sample) => {
    setErrorMsg('');
    try {
      if (sample.isUploaded) {
        await drumEngine.previewSampleData(sample);
      } else {
        await drumEngine.previewSampleUrl(sample.url);
      }
    } catch (err) {
      setErrorMsg(err?.message || `Could not preview "${sample.fileName}".`);
    }
  };

  const handleUseSample = async (sample) => {
    setBusyId(sample.id);
    setErrorMsg('');
    try {
      if (sample.isUploaded) {
        await onSelectUploadedSample(channel.id, sample);
      } else {
        await onSelectFolderSample(channel.id, sample);
      }
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || `Could not load "${sample.fileName}".`);
    } finally {
      setBusyId(null);
    }
  };

  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusyId('upload');
    setErrorMsg('');
    try {
      await onUploadFile(channel.id, file);
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || `Could not load "${file.name}".`);
    } finally {
      setBusyId(null);
    }
  };

  const handleSlurpSubmit = async (e) => {
    e.preventDefault();
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setErrorMsg('Enter an audio file URL.');
      return;
    }
    if (!onSlurpUrl) return;
    setBusyId('url');
    setErrorMsg('');
    try {
      await onSlurpUrl(channel.id, trimmed, urlName.trim());
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || 'Could not fetch audio from that URL.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sample-browser-title"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-xl border border-line bg-rack p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-line pb-4">
          <div className="min-w-0">
            <h2
              id="sample-browser-title"
              className="font-display text-xl font-bold text-ink"
            >
              Choose Sample — {channel.name}
            </h2>
            <p className="mt-1 text-xs text-ink-muted">
              {currentSampleName
                ? `Active: ${currentSampleName}`
                : `Using built-in synth (${channel.short} · ${channel.noteName})`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sample browser"
            className="rounded-md p-2 text-ink-muted hover:bg-panel hover:text-ink cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Switch */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 rounded-md border border-line bg-well p-1">
            <button
              type="button"
              onClick={() => setMode('folders')}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'folders'
                  ? 'bg-panel text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <FolderOpen className="h-3.5 w-3.5" />
              Browse Folders
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('upload');
                setErrorMsg('');
              }}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'upload'
                  ? 'bg-panel text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Upload className="h-3.5 w-3.5" />
              Upload Sample
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('url');
                setErrorMsg('');
              }}
              className={`inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === 'url'
                  ? 'bg-panel text-ink shadow-xs'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              <Link2 className="h-3.5 w-3.5" />
              From URL
            </button>
          </div>

          {currentSampleName && (
            <button
              type="button"
              onClick={() => {
                onClearSample(channel.id);
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-line bg-well px-3 py-1.5 text-xs font-medium text-ink-muted transition-colors hover:border-line-strong hover:text-ink whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Use Built-In Synth
            </button>
          )}
        </div>

        {mode === 'folders' ? (
          <div className="mt-4 flex min-h-0 flex-1 flex-col gap-3">
            {/* Folder filter + search */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedFolder('all')}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    selectedFolder === 'all'
                      ? 'border-amber-accent/60 bg-panel text-amber-bright'
                      : 'border-line bg-well text-ink-muted hover:text-ink'
                  }`}
                >
                  All Folders
                  <span className="ml-1.5 font-mono text-[10px] text-ink-subtle tabular-nums">
                    {allSamples.length}
                  </span>
                </button>
                {folders.map((folder) => (
                  <button
                    key={folder.id}
                    type="button"
                    onClick={() => setSelectedFolder(folder.id)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      selectedFolder === folder.id
                        ? 'border-amber-accent/60 bg-panel text-amber-bright'
                        : 'border-line bg-well text-ink-muted hover:text-ink'
                    }`}
                  >
                    {folder.label}
                    <span className="ml-1.5 font-mono text-[10px] text-ink-subtle tabular-nums">
                      {folder.count}
                    </span>
                  </button>
                ))}
              </div>

              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-subtle" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Filter samples..."
                  className="w-44 rounded-md border border-line bg-well py-1.5 pl-8 pr-2.5 text-xs text-ink placeholder:text-ink-subtle focus:border-amber-accent focus:outline-none"
                />
              </div>
            </div>

            {/* Sample List */}
            <div className="min-h-[220px] flex-1 overflow-y-auto rounded-lg border border-line bg-well">
              {allSamples.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center px-6 py-12 text-center">
                  <p className="text-sm font-medium text-ink">
                    No audio files found in samples folder
                  </p>
                  <p className="mt-1 text-xs text-ink-muted">
                    Add WAV or MP3 files under <code className="font-mono">samples/</code> (for
                    example <code className="font-mono">samples/kicks/</code>) or upload a sample
                    directly.
                  </p>
                  <button
                    type="button"
                    onClick={() => setMode('upload')}
                    className="mt-4 rounded-md bg-amber-accent px-4 py-2 text-xs font-semibold text-canvas hover:bg-amber-bright cursor-pointer"
                  >
                    Upload Sample
                  </button>
                </div>
              ) : filteredSamples.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center px-6 py-12 text-center">
                  <p className="text-sm font-medium text-ink">No matching samples</p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedFolder('all');
                      setQuery('');
                    }}
                    className="mt-3 rounded-md border border-line bg-panel px-3 py-1.5 text-xs text-ink hover:border-line-strong cursor-pointer"
                  >
                    Show All Samples
                  </button>
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  {filteredSamples.map((sample) => {
                    const isCurrent = currentSampleName === sample.fileName;
                    const isBusy = busyId === sample.id;
                    return (
                      <li
                        key={sample.id}
                        className="flex items-center justify-between gap-3 px-3 py-2.5 transition-colors hover:bg-panel/60"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => handlePreview(sample)}
                            aria-label={`Preview ${sample.fileName}`}
                            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-line bg-panel text-ink transition-colors hover:border-amber-accent hover:text-amber-bright cursor-pointer touch-manipulation"
                          >
                            <Play className="h-3.5 w-3.5 fill-current" />
                          </button>
                          <div className="min-w-0">
                            <div className="truncate text-xs font-medium text-ink">
                              {sample.fileName}
                            </div>
                            <div className="mt-0.5 text-[11px] text-ink-subtle">
                              {sample.isUploaded
                                ? 'Uploaded'
                                : `samples / ${sample.folderLabel}`}
                              {isCurrent ? ' · Active' : ''}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {sample.isUploaded && onDeleteUploadedSample && (
                            <button
                              type="button"
                              aria-label={`Remove ${sample.fileName} from uploaded samples`}
                              onClick={() => onDeleteUploadedSample(sample.id)}
                              className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-line bg-well text-ink-subtle transition-colors hover:border-red-500/50 hover:text-red-300 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={busyId !== null}
                            onClick={() => handleUseSample(sample)}
                            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 ${
                              isCurrent
                                ? 'border border-amber-accent/60 bg-amber-accent/15 text-amber-bright'
                                : 'bg-panel border border-line text-ink hover:border-amber-accent hover:text-amber-bright'
                            }`}
                          >
                            {isBusy ? 'Loading...' : isCurrent ? 'Selected' : 'Use'}
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>
        ) : mode === 'upload' ? (
          <div className="mt-4 flex flex-col items-center justify-center rounded-lg border border-dashed border-line-strong bg-well px-6 py-14 text-center">
            <Upload className="h-7 w-7 text-amber-bright" />
            <p className="mt-3 text-sm font-semibold text-ink">
              Upload an audio file from your device
            </p>
            <p className="mt-1 text-xs text-ink-muted">
              Supports WAV, MP3, M4A, OGG, FLAC, and AIFF one-shot samples.
            </p>
            <label className="mt-5 inline-flex cursor-pointer items-center gap-2 rounded-md bg-amber-accent px-5 py-2.5 text-xs font-semibold text-canvas transition-colors hover:bg-amber-bright">
              <Upload className="h-3.5 w-3.5" />
              {busyId === 'upload' ? 'Loading...' : 'Select Audio File'}
              <input
                type="file"
                aria-label={`Upload audio sample for ${channel.name}`}
                className="sr-only"
                onChange={handleFileChange}
              />
            </label>
          </div>
        ) : (
          <form
            onSubmit={handleSlurpSubmit}
            className="mt-4 flex flex-col gap-4 rounded-lg border border-line bg-well p-6"
          >
            <div>
              <h3 className="text-sm font-semibold text-ink">
                Grab a sample from a URL
              </h3>
              <p className="mt-1 text-xs text-ink-muted">
                Paste a direct link to a WAV, MP3, OGG, M4A, FLAC, or AIFF file (up to 15 MB). It
                loads straight onto {channel.name} and saves into your Uploaded list.
              </p>
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-medium text-ink-muted">Audio File URL</span>
              <input
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://example.com/samples/kick.wav"
                autoComplete="off"
                spellCheck={false}
                className="h-10 rounded-md border border-line bg-rack px-3 text-sm text-ink placeholder:text-ink-subtle focus:border-amber-accent focus:outline-none"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-[11px] font-medium text-ink-muted">
                Save As Name (optional)
              </span>
              <input
                type="text"
                value={urlName}
                onChange={(e) => setUrlName(e.target.value)}
                placeholder="Defaults to the filename from the URL"
                className="h-10 rounded-md border border-line bg-rack px-3 text-sm text-ink placeholder:text-ink-subtle focus:border-amber-accent focus:outline-none"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="text-[11px] text-ink-subtle">
                Remote sites must allow direct browser downloads.
              </span>
              <button
                type="submit"
                disabled={busyId !== null}
                className="inline-flex min-h-[38px] items-center gap-2 rounded-md bg-amber-accent px-5 py-2 text-xs font-semibold text-canvas transition-colors hover:bg-amber-bright disabled:opacity-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Link2 className="h-3.5 w-3.5" />
                {busyId === 'url' ? 'Fetching...' : 'Fetch & Load Sample'}
              </button>
            </div>
          </form>
        )}

        {errorMsg && (
          <p className="mt-3 text-xs text-red-300" role="alert">
            {errorMsg}
          </p>
        )}
      </div>
    </div>
  );
}
