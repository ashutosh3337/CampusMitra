import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Camera,
  FileText,
  MapPin,
  Send,
} from 'lucide-react';
import { useRouter } from '../../hooks/useRouter';
import { useAuth } from '../../hooks/useAuth';
import { useTickets } from '../../hooks/useTickets';
import { CAMPUS_BUILDINGS } from '../../lib/seed-data';
import {
  detectDuplicateTickets,
  predictIssueRouting,
  predictIssueRoutingWithAI,
} from '../../lib/routing-engine';
import { hasValidationErrors, validateReportIssueForm } from '../../lib/validation';
import {
  ALLOWED_PHOTO_MIME_TYPES,
  compressImageToDataUrl,
  createPhotoPreviewUrl,
  formatFileSize,
  MAX_PHOTOS_PER_TICKET,
  revokePhotoPreviewUrl,
  validatePhotoBatch,
} from '../../lib/photo-upload';
import { isSafeImageSource, sanitizeFileName } from '../../lib/sanitize';
import { CATEGORY_LABELS, cn } from '../../lib/utils';
import type {
  ReportIssueValues,
  ReportMethod,
  RoutingPrediction,
  TicketPhoto,
  ValidationErrors,
} from '../../types';
import { AppShell } from '../../components/layout/AppShell';
import { Card, CardContent } from '../../components/ui/card';
import { Button } from '../../components/ui/button';
import { Input } from '../../components/ui/input';
import { Textarea } from '../../components/ui/textarea';
import { Label } from '../../components/ui/label';
import { EASE_OUT_EXPO, SPRING_SNAPPY } from '../../components/ui/motion';
import {
  CATEGORY_CHIPS,
  PRIORITY_CHIPS,
  REPORT_STEPS,
  type ReportStepId,
} from '../../components/report/report-constants';
import { ReportPhotoDropzone } from '../../components/report/ReportPhotoDropzone';
import { ReportStepIndicator } from '../../components/report/ReportStepIndicator';
import { ReportLocationFields } from '../../components/report/ReportLocationFields';
import { LiveRoutingPreviewCard } from '../../components/report/LiveRoutingPreviewCard';

const ACCEPT_IMAGE_TYPES = ALLOWED_PHOTO_MIME_TYPES.join(',');

export function ReportIssuePage() {
  const { navigate } = useRouter();
  const { user } = useAuth();
  const { tickets, createTicket, upvoteTicket } = useTickets();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const activePreviewUrlsRef = useRef<Set<string>>(new Set());

  const [step, setStep] = useState<ReportStepId>(1);
  const [values, setValues] = useState<ReportIssueValues>({
    reportMethod: 'text',
    photos: [],
    title: '',
    description: '',
    building: CAMPUS_BUILDINGS[1].building,
    floor: '2nd Floor',
    roomOrArea: '',
    category: 'auto',
    priority: 'auto',
  });
  const [errors, setErrors] = useState<ValidationErrors<ReportIssueValues>>({});
  const [photoStatusMsg, setPhotoStatusMsg] = useState<string | null>(null);
  const [upvotedDuplicateId, setUpvotedDuplicateId] = useState<string | null>(null);
  const [aiRoutingPrediction, setAiRoutingPrediction] = useState<RoutingPrediction | null>(null);

  // Revoke any active blob: preview URLs when the reporting page unmounts
  useEffect(() => {
    const trackedUrls = activePreviewUrlsRef.current;
    return () => {
      trackedUrls.forEach((url) => revokePhotoPreviewUrl(url));
      trackedUrls.clear();
    };
  }, []);

  const baseRoutingPrediction = useMemo(
    () =>
      predictIssueRouting({
        title: values.title,
        description: values.description,
        building: values.building,
        overrideCategory: values.category,
        overridePriority: values.priority,
      }),
    [values.title, values.description, values.building, values.category, values.priority]
  );

  const duplicateMatches = useMemo(() => {
    if (values.title.trim().length < 4 && values.roomOrArea.trim().length < 2) {
      return [];
    }
    return detectDuplicateTickets(
      {
        title: values.title,
        description: values.description,
        building: values.building,
        roomOrArea: values.roomOrArea,
        category: baseRoutingPrediction.category,
      },
      tickets
    );
  }, [
    values.title,
    values.description,
    values.building,
    values.roomOrArea,
    baseRoutingPrediction.category,
    tickets,
  ]);

  // Debounced hybrid Gemini AI routing with instant deterministic fallback (>2.5s timeout or offline)
  useEffect(() => {
    const hasMeaningfulInput = values.title.trim().length >= 5 || values.photos.length > 0;
    if (!hasMeaningfulInput) {
      setAiRoutingPrediction(null);
      return;
    }

    let cancelled = false;
    const debounceTimer = window.setTimeout(() => {
      void predictIssueRoutingWithAI({
        title: values.title,
        description: values.description,
        building: values.building,
        floor: values.floor,
        roomOrArea: values.roomOrArea,
        overrideCategory: values.category,
        overridePriority: values.priority,
        photos: values.photos,
        candidateDuplicates: duplicateMatches.map((match) => match.ticket),
      }).then((prediction) => {
        if (!cancelled) {
          setAiRoutingPrediction(prediction);
        }
      });
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(debounceTimer);
    };
  }, [
    values.title,
    values.description,
    values.building,
    values.floor,
    values.roomOrArea,
    values.category,
    values.priority,
    values.photos,
    duplicateMatches,
  ]);

  const routingPrediction = aiRoutingPrediction ?? baseRoutingPrediction;

  const handleFieldChange = useCallback(
    <K extends keyof ReportIssueValues>(field: K, val: ReportIssueValues[K]) => {
      setValues((prev) => {
        if (field === 'building') {
          const nextBuilding = CAMPUS_BUILDINGS.find((b) => b.building === val);
          return {
            ...prev,
            building: String(val),
            floor: nextBuilding?.floors[0] ?? 'Ground',
          };
        }
        return { ...prev, [field]: val };
      });

      setErrors((prev) => {
        if (!prev[field]) return prev;
        const next = { ...prev };
        delete next[field];
        return next;
      });
    },
    []
  );

  const handleSelectBuilding = useCallback(
    (building: string) => handleFieldChange('building', building),
    [handleFieldChange]
  );

  const handleSelectFloor = useCallback(
    (floor: string) => handleFieldChange('floor', floor),
    [handleFieldChange]
  );

  const handleChangeRoom = useCallback(
    (room: string) => handleFieldChange('roomOrArea', room),
    [handleFieldChange]
  );

  const handleMethodChange = useCallback((nextMethod: ReportMethod) => {
    setValues((prev) => ({ ...prev, reportMethod: nextMethod }));
    setErrors((prev) => {
      const next = { ...prev };
      delete next.description;
      delete next.photos;
      return next;
    });
  }, []);

  const handleAddFiles = useCallback(
    async (fileList: FileList | null) => {
      if (!fileList || fileList.length === 0) return;
      setPhotoStatusMsg(null);

      const { accepted, rejectedMessages } = validatePhotoBatch(
        Array.from(fileList),
        values.photos.length,
        MAX_PHOTOS_PER_TICKET
      );

      if (rejectedMessages.length > 0) {
        setPhotoStatusMsg(rejectedMessages[0]);
      }
      if (accepted.length === 0) {
        return;
      }

      try {
        const processed: TicketPhoto[] = await Promise.all(
          accepted.map(async (file, idx) => {
            const dataUrl = await compressImageToDataUrl(file);
            const previewUrl = createPhotoPreviewUrl(file);
            if (previewUrl) {
              activePreviewUrlsRef.current.add(previewUrl);
            }
            return {
              id: `photo-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
              name: sanitizeFileName(file.name, `campus-photo-${idx + 1}.jpg`),
              dataUrl,
              previewUrl,
              mimeType: file.type,
              sizeLabel: formatFileSize(file.size),
              addedAt: new Date().toISOString(),
            };
          })
        );

        setValues((prev) => ({
          ...prev,
          photos: [...prev.photos, ...processed].slice(0, MAX_PHOTOS_PER_TICKET),
        }));

        setErrors((prev) => {
          if (!prev.photos) return prev;
          const next = { ...prev };
          delete next.photos;
          return next;
        });
      } catch {
        setPhotoStatusMsg(
          'Unable to process the selected photo. Please try a JPG, PNG, or WebP file.'
        );
      }
    },
    [values.photos.length]
  );

  const handleRemovePhoto = useCallback((photoId: string) => {
    setValues((prev) => {
      const target = prev.photos.find((p) => p.id === photoId);
      if (target?.previewUrl) {
        revokePhotoPreviewUrl(target.previewUrl);
        activePreviewUrlsRef.current.delete(target.previewUrl);
      }
      return {
        ...prev,
        photos: prev.photos.filter((p) => p.id !== photoId),
      };
    });
    setPhotoStatusMsg(null);
  }, []);

  const handleUpvoteDuplicate = useCallback(
    (ticketId: string) => {
      upvoteTicket(ticketId, user.id, { isDuplicateMerge: true });
      setUpvotedDuplicateId(ticketId);
    },
    [upvoteTicket, user.id]
  );

  const validateStep = useCallback(
    (targetStep: ReportStepId): boolean => {
      const allErrors = validateReportIssueForm(values);
      if (targetStep === 1) {
        const step1Errors: ValidationErrors<ReportIssueValues> = {};
        if (allErrors.photos) step1Errors.photos = allErrors.photos;
        if (allErrors.title) step1Errors.title = allErrors.title;
        if (allErrors.description) step1Errors.description = allErrors.description;
        if (hasValidationErrors(step1Errors)) {
          setErrors(step1Errors);
          return false;
        }
        return true;
      }

      if (targetStep === 2) {
        const step2Errors: ValidationErrors<ReportIssueValues> = {};
        if (allErrors.building) step2Errors.building = allErrors.building;
        if (allErrors.floor) step2Errors.floor = allErrors.floor;
        if (allErrors.roomOrArea) step2Errors.roomOrArea = allErrors.roomOrArea;
        if (hasValidationErrors(step2Errors)) {
          setErrors(step2Errors);
          return false;
        }
        return true;
      }

      return true;
    },
    [values]
  );

  const handleNextStep = useCallback(() => {
    if (!validateStep(step)) return;
    setErrors({});
    setStep((prev) => (prev < 3 ? ((prev + 1) as ReportStepId) : prev));
  }, [step, validateStep]);

  const handleJumpToStep = useCallback(
    (nextStep: ReportStepId) => {
      if (nextStep < step) {
        setStep(nextStep);
        return;
      }
      if (nextStep === 2 && validateStep(1)) {
        setErrors({});
        setStep(2);
      } else if (nextStep === 3 && validateStep(1) && validateStep(2)) {
        setErrors({});
        setStep(3);
      }
    },
    [step, validateStep]
  );

  const handleTrackTickets = useCallback(() => navigate('/my-tickets'), [navigate]);
  const handleCancel = useCallback(() => navigate('/dashboard'), [navigate]);
  const handlePrevStep = useCallback(
    () => setStep((prev) => (prev > 1 ? ((prev - 1) as ReportStepId) : prev)),
    []
  );

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (step < 3) {
        handleNextStep();
        return;
      }
      const validationErrors = validateReportIssueForm(values);
      if (hasValidationErrors(validationErrors)) {
        setErrors(validationErrors);
        if (validationErrors.photos || validationErrors.title || validationErrors.description) {
          setStep(1);
        } else if (
          validationErrors.building ||
          validationErrors.floor ||
          validationErrors.roomOrArea
        ) {
          setStep(2);
        }
        return;
      }

      createTicket(values, user, routingPrediction);
      navigate('/my-tickets');
    },
    [step, handleNextStep, values, createTicket, user, routingPrediction, navigate]
  );

  const isPhotoMode = values.reportMethod === 'photo';

  return (
    <AppShell
      title="Report a Facility Issue"
      subtitle="Guided photo or text intake with instant visual location chips and real-time automated department routing."
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Sleek 3-Step Guided Intake Card */}
        <Card className="lg:col-span-7 overflow-hidden">
          <ReportStepIndicator currentStep={step} onSelectStep={handleJumpToStep} />

          <CardContent className="p-5 sm:p-6">
            <form onSubmit={handleSubmit} noValidate>
              {/* Hidden file & camera inputs restricted to strict MIME allowlist */}
              <input
                ref={fileInputRef}
                id="issue-photo-upload"
                type="file"
                accept={ACCEPT_IMAGE_TYPES}
                multiple
                className="sr-only"
                onChange={(e) => {
                  void handleAddFiles(e.target.files);
                  e.target.value = '';
                }}
              />
              <input
                ref={cameraInputRef}
                type="file"
                accept={ACCEPT_IMAGE_TYPES}
                capture="environment"
                className="sr-only"
                onChange={(e) => {
                  void handleAddFiles(e.target.files);
                  e.target.value = '';
                }}
              />

              <AnimatePresence mode="wait" initial={false}>
                {/* STEP 1: PHOTO/TEXT + CATEGORY CHIPS */}
                {step === 1 && (
                  <motion.div
                    key="step-1"
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
                    className="space-y-5"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div>
                        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                          What needs attention?
                        </h2>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          Snap a photo or describe the issue — CampusMitra classifies it live.
                        </p>
                      </div>

                      {/* Report by Text or Photo Segmented Control */}
                      <div
                        role="tablist"
                        aria-label="Choose report method"
                        className="inline-flex rounded-xl border border-slate-900/[0.08] dark:border-white/[0.08] bg-slate-100/80 dark:bg-[#060913] p-1 self-start sm:self-auto"
                      >
                        {(
                          [
                            { id: 'text', label: 'By Text', icon: FileText },
                            { id: 'photo', label: 'By Photo', icon: Camera },
                          ] as const
                        ).map((mode) => {
                          const Icon = mode.icon;
                          const active = values.reportMethod === mode.id;
                          return (
                            <button
                              key={mode.id}
                              type="button"
                              role="tab"
                              aria-selected={active}
                              onClick={() => handleMethodChange(mode.id)}
                              className={cn(
                                'relative inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/70 dark:focus-visible:ring-sky-400/70',
                                active
                                  ? 'text-white dark:text-[#060913] dark:font-semibold'
                                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                              )}
                            >
                              {active && (
                                <motion.span
                                  layoutId="report-mode-pill"
                                  transition={SPRING_SNAPPY}
                                  className="absolute inset-0 rounded-lg bg-blue-700 dark:bg-sky-400 shadow-xs"
                                  aria-hidden="true"
                                />
                              )}
                              <Icon className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
                              <span className="relative z-10">{mode.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <ReportPhotoDropzone
                      isPhotoMode={isPhotoMode}
                      photos={values.photos}
                      error={errors.photos}
                      statusMessage={photoStatusMsg}
                      onSelectFiles={(files) => void handleAddFiles(files)}
                      onOpenFilePicker={() => fileInputRef.current?.click()}
                      onOpenCamera={() => cameraInputRef.current?.click()}
                      onRemovePhoto={handleRemovePhoto}
                    />

                    {/* Issue Summary */}
                    <div>
                      <Label htmlFor="issue-title" required>
                        Issue Summary
                      </Label>
                      <Input
                        id="issue-title"
                        placeholder="e.g., Broken projector HDMI port or Wi-Fi dropping in Lab 204"
                        value={values.title}
                        maxLength={140}
                        onChange={(e) => handleFieldChange('title', e.target.value)}
                        hasError={Boolean(errors.title)}
                        aria-describedby={errors.title ? 'issue-title-error' : undefined}
                      />
                      {errors.title && (
                        <p
                          id="issue-title-error"
                          role="alert"
                          className="mt-1.5 flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400"
                        >
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          {errors.title}
                        </p>
                      )}
                    </div>

                    {/* Description */}
                    <div>
                      <Label htmlFor="issue-description" required={!isPhotoMode}>
                        {isPhotoMode ? 'Additional Notes (Optional)' : 'Detailed Description'}
                      </Label>
                      <Textarea
                        id="issue-description"
                        placeholder={
                          isPhotoMode
                            ? 'Optional notes about what is visible in the photo...'
                            : 'Describe symptoms, equipment number, or safety hazards...'
                        }
                        value={values.description}
                        maxLength={2000}
                        onChange={(e) => handleFieldChange('description', e.target.value)}
                        hasError={Boolean(errors.description)}
                        aria-describedby={
                          errors.description ? 'issue-description-error' : undefined
                        }
                      />
                      {errors.description && (
                        <p
                          id="issue-description-error"
                          role="alert"
                          className="mt-1.5 flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400"
                        >
                          <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          {errors.description}
                        </p>
                      )}
                    </div>

                    {/* Instant Visual Category Chips */}
                    <div>
                      <Label>Facility Category</Label>
                      <div
                        className="grid grid-cols-2 sm:grid-cols-3 gap-2"
                        role="group"
                        aria-label="Choose facility category"
                      >
                        {CATEGORY_CHIPS.map((chip) => {
                          const Icon = chip.icon;
                          const selected = values.category === chip.id;
                          return (
                            <motion.button
                              key={chip.id}
                              type="button"
                              whileTap={{ scale: 0.97 }}
                              aria-pressed={selected}
                              onClick={() => handleFieldChange('category', chip.id)}
                              className={cn(
                                'flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/70 dark:focus-visible:ring-sky-400/70',
                                selected
                                  ? 'border-blue-600/50 dark:border-sky-400/50 bg-blue-50/90 dark:bg-sky-400/12 text-blue-800 dark:text-sky-200 shadow-xs'
                                  : 'border-slate-900/[0.08] dark:border-white/[0.08] bg-white dark:bg-white/[0.02] text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-white/[0.16]'
                              )}
                            >
                              <Icon
                                className={cn(
                                  'h-3.5 w-3.5 shrink-0',
                                  selected
                                    ? 'text-blue-700 dark:text-sky-400'
                                    : 'text-slate-400 dark:text-slate-500'
                                )}
                                aria-hidden="true"
                              />
                              <span className="truncate">{chip.label}</span>
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>
                  </motion.div>
                )}

                {/* STEP 2: VISUAL BUILDING & FLOOR CHIPS + ROOM */}
                {step === 2 && (
                  <ReportLocationFields
                    building={values.building}
                    floor={values.floor}
                    roomOrArea={values.roomOrArea}
                    roomError={errors.roomOrArea}
                    onSelectBuilding={handleSelectBuilding}
                    onSelectFloor={handleSelectFloor}
                    onChangeRoom={handleChangeRoom}
                  />
                )}

                {/* STEP 3: URGENCY CHIPS & REVIEW */}
                {step === 3 && (
                  <motion.div
                    key="step-3"
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -10 }}
                    transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
                    className="space-y-5"
                  >
                    <div>
                      <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                        Confirm urgency &amp; dispatch
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Keep Auto-Assess or override the SLA priority tier before submitting.
                      </p>
                    </div>

                    {/* Visual Urgency / SLA Chips */}
                    <div>
                      <Label>Urgency / SLA Tier</Label>
                      <div
                        className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                        role="group"
                        aria-label="Select urgency SLA tier"
                      >
                        {PRIORITY_CHIPS.map((tier) => {
                          const selected = values.priority === tier.id;
                          return (
                            <motion.button
                              key={tier.id}
                              type="button"
                              whileTap={{ scale: 0.98 }}
                              aria-pressed={selected}
                              onClick={() => handleFieldChange('priority', tier.id)}
                              className={cn(
                                'flex items-start justify-between gap-2 rounded-xl border p-3 text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/70 dark:focus-visible:ring-sky-400/70',
                                selected
                                  ? 'border-blue-600/50 dark:border-sky-400/50 bg-blue-50/90 dark:bg-sky-400/12 shadow-xs'
                                  : 'border-slate-900/[0.08] dark:border-white/[0.08] bg-white dark:bg-white/[0.02] hover:border-slate-300 dark:hover:border-white/[0.16]'
                              )}
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span
                                    className={cn('h-2 w-2 rounded-full shrink-0', tier.dotClass)}
                                    aria-hidden="true"
                                  />
                                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                                    {tier.label}
                                  </span>
                                </div>
                                <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                                  {tier.desc}
                                </p>
                              </div>
                              <span className="font-mono text-[11px] font-semibold text-blue-700 dark:text-sky-400 shrink-0 tabular-nums">
                                {tier.sla}
                              </span>
                            </motion.button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Dispatch Review Summary */}
                    <div className="rounded-xl border border-slate-900/[0.08] dark:border-white/[0.08] bg-slate-50/80 dark:bg-white/[0.02] p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                          Ready to Dispatch
                        </span>
                        <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                          {isPhotoMode ? 'Photo + Location' : 'Text + Location'}
                        </span>
                      </div>

                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                        {values.title || 'Untitled campus issue'}
                      </p>

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-400">
                        <span className="inline-flex items-center gap-1">
                          <MapPin
                            className="h-3.5 w-3.5 text-blue-700 dark:text-sky-400"
                            aria-hidden="true"
                          />
                          {values.building} · {values.floor} · {values.roomOrArea}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{CATEGORY_LABELS[routingPrediction.category]}</span>
                      </div>

                      {values.photos.length > 0 && (
                        <div className="flex items-center gap-2 pt-1">
                          {values.photos.map((photo, idx) => {
                            const thumbSrc =
                              photo.previewUrl && isSafeImageSource(photo.previewUrl)
                                ? photo.previewUrl
                                : isSafeImageSource(photo.dataUrl)
                                ? photo.dataUrl
                                : '';
                            return (
                              <div
                                key={photo.id}
                                className="h-12 w-16 overflow-hidden rounded-lg border border-slate-900/[0.08] dark:border-white/[0.1]"
                              >
                                {thumbSrc && (
                                  <img
                                    src={thumbSrc}
                                    alt={`Review thumbnail ${idx + 1} of ${values.photos.length}: ${photo.name}`}
                                    className="h-full w-full object-cover"
                                  />
                                )}
                              </div>
                            );
                          })}
                          <span className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">
                            {values.photos.length} photo{values.photos.length > 1 ? 's' : ''}{' '}
                            attached
                          </span>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Step Footer Actions */}
              <div className="mt-6 pt-5 border-t border-slate-900/[0.07] dark:border-white/[0.07] flex flex-wrap items-center justify-between gap-3">
                {step === 1 ? (
                  <Button variant="outline" onClick={handleCancel}>
                    Cancel
                  </Button>
                ) : (
                  <Button variant="outline" onClick={handlePrevStep}>
                    <ArrowLeft className="h-4 w-4" aria-hidden="true" />
                    Back
                  </Button>
                )}

                {step < 3 ? (
                  <Button
                    key="step-continue-btn"
                    type="button"
                    variant="primary"
                    size="lg"
                    onClick={handleNextStep}
                  >
                    Continue to {REPORT_STEPS[step].shortLabel}
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </Button>
                ) : (
                  <Button key="step-submit-btn" type="submit" variant="primary" size="lg">
                    <Send className="h-4 w-4" aria-hidden="true" />
                    Submit &amp; Auto-Route Ticket
                  </Button>
                )}
              </div>
            </form>
          </CardContent>
        </Card>

        <LiveRoutingPreviewCard
          routingPrediction={routingPrediction}
          isPhotoMode={isPhotoMode}
          photoCount={values.photos.length}
          duplicateMatches={duplicateMatches}
          currentUserId={user.id}
          upvotedDuplicateId={upvotedDuplicateId}
          onUpvoteDuplicate={handleUpvoteDuplicate}
          onTrackTickets={handleTrackTickets}
        />
      </div>
    </AppShell>
  );
}
