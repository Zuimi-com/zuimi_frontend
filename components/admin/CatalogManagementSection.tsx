"use client";

import { extractDate } from "@/lib/utils";
import {
  CatalogGenre,
  CatalogProducer,
  CatalogProfile,
  useCreateActor,
  useCreateDirector,
  useCreateGenre,
  useCreateProducer,
  useSendProducerVerification,
  useDeactivateActor,
  useDeactivateDirector,
  useDeactivateGenre,
  useDeactivateProducer,
  useActivateActor,
  useActivateDirector,
  useActivateGenre,
  useActivateProducer,
  useGetActors,
  useGetDirectors,
  useGetGenres,
  useGetProducers,
  useUpdateActor,
  useUpdateDirector,
  useUpdateGenre,
  useUpdateProducer,
} from "@/features/dashboard/service/movie-catalog";
import { AlertCircle, BriefcaseBusiness, Camera, Check, Crown, Film, Loader2, Music, Pencil, Plus, Power, Trash2, X, RotateCcw } from "lucide-react";
import { Fragment, useEffect, useId, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { useAdminAuth } from "@/features/dashboard/context/admin-auth-context";
import { hasAdminPermission } from "@/features/dashboard/permissions";
import { useAdminTutorial } from "@/components/admin/tutorials/AdminTutorialProvider";

type FormValues = {
  primary: string;
  secondary: string;
  imageFile: File | null;
};

type EntityRow = {
  id: string;
  primary: string;
  secondary: string | null;
  imageUrl?: string | null;
  emailVerified?: boolean;
  status: "active" | "inactive";
  updatedAt: string;
};

type MutationResult = {
  payload: unknown;
  status: number;
};

type EntitySectionProps = {
  title: string;
  description: string;
  primaryLabel: string;
  secondaryLabel: string;
  supportsImage?: boolean;
  rows: EntityRow[];
  isLoading: boolean;
  isBusy: boolean;
  canManage: boolean;
  onCreate: (values: FormValues) => Promise<MutationResult>;
  onUpdate: (id: string, values: FormValues) => Promise<MutationResult>;
  onDeactivate: (id: string) => Promise<MutationResult>;
  onActivate: (id: string) => Promise<MutationResult>;
  onSendVerification?: (id: string) => Promise<void>;
};

export type CatalogSectionMode = "all" | "directors" | "actors" | "genres" | "producers";

type CatalogManagementSectionProps = {
  mode?: CatalogSectionMode;
};

const getErrorMessage = (error: unknown): string => {
  if (typeof error === "object" && error !== null && "response" in error) {
    const err = error as {
      response?: {
        data?: Record<string, unknown>;
      };
      message?: string;
    };

    const firstServerMessage = err.response?.data
      ? Object.values(err.response.data).flat().join(" ")
      : "";
    return firstServerMessage || err.message || "Request failed";
  }

  return "Request failed";
};

function ConfirmDialog({
  isOpen,
  title,
  description,
  confirmText,
  cancelText,
  isDangerous,
  isLoading,
  onConfirm,
  onCancel,
}: {
  isOpen: boolean;
  title: string;
  description: string;
  confirmText: string;
  cancelText: string;
  isDangerous: boolean;
  isLoading: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/40 p-3 sm:p-4">
      <div
        data-tutorial="catalog-confirm-dialog"
        className="max-h-full w-full max-w-sm overflow-y-auto rounded-2xl bg-white p-4 shadow-2xl sm:p-6"
      >
        <div className="mb-4 flex items-start gap-3">
          <div
            className={`flex h-10 w-10 items-center justify-center rounded-full ${
              isDangerous ? "bg-red-100" : "bg-blue-100"
            }`}
          >
            {isDangerous ? (
              <AlertCircle className="h-6 w-6 text-red-600" />
            ) : (
              <Check className="h-6 w-6 text-blue-600" />
            )}
          </div>
          <div>
            <h3 className="font-semibold text-slate-900">{title}</h3>
            <p className="mt-1 text-sm text-slate-600">{description}</p>
          </div>
        </div>

        <div className="flex gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={isLoading}
            className="flex-1 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50"
          >
            {cancelText}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={isLoading}
            className={`flex-1 inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-medium text-white transition disabled:opacity-50 ${
              isDangerous
                ? "bg-red-600 hover:bg-red-700"
                : "bg-blue-600 hover:bg-blue-700"
            }`}
          >
            {isLoading ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              confirmText
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

function EntitySection({
  title,
  description,
  primaryLabel,
  secondaryLabel,
  supportsImage = false,
  rows,
  isLoading,
  isBusy,
  canManage,
  onCreate,
  onUpdate,
  onDeactivate,
  onActivate,
  onSendVerification,
}: EntitySectionProps) {
  const fieldsId = useId();
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<FormValues>({
    primary: "",
    secondary: "",
    imageFile: null,
  });
  const [imageError, setImageError] = useState("");
  const [localImagePreview, setLocalImagePreview] = useState<string | null>(null);
  const [deactivateConfirm, setDeactivateConfirm] = useState<string | null>(null);
  const [activateConfirm, setActivateConfirm] = useState<string | null>(null);
  const [deactivateLoading, setDeactivateLoading] = useState(false);
  const [activateLoading, setActivateLoading] = useState(false);
  const [isExpanded, setIsExpanded] = useState(true);
  const { isPlayback, demoState } = useAdminTutorial();
  const tutorialSlug = title.toLowerCase();
  const fixtureRow: EntityRow = {
    id: `tutorial-${tutorialSlug}`,
    primary: title === "Genres" ? "Drama" : `Tutorial ${title.slice(0, -1)}`,
    secondary:
      title === "Producers"
        ? "producer@example.com"
        : title === "Genres"
          ? "Character-led stories"
          : "A local example used only during this tutorial.",
    imageUrl: null,
    status: demoState === "reactivate" ? "inactive" : "active",
    updatedAt: new Date().toISOString(),
  };
  const displayRows = isPlayback ? [fixtureRow] : rows;

  const activeCount = displayRows.filter(
    (item) => item.status === "active",
  ).length;

  const inactiveCount = displayRows.length - activeCount;

  const resetForm = () => {
    setAdding(false);
    setImageError("");
    setEditingId(null);
    setForm({ primary: "", secondary: "", imageFile: null });
  };

  useEffect(() => {
    if (!isPlayback || demoState !== "edit") return;
    setEditingId(fixtureRow.id);
    setForm({
      primary: fixtureRow.primary,
      secondary: fixtureRow.secondary || "",
      imageFile: null,
    });
  }, [demoState, isPlayback, title]);

  useEffect(() => {
    if (!form.imageFile) {
      setLocalImagePreview(null);
      return;
    }

    const objectUrl = URL.createObjectURL(form.imageFile);
    setLocalImagePreview(objectUrl);

    return () => {
      URL.revokeObjectURL(objectUrl);
    };
  }, [form.imageFile]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!canManage || isPlayback) return;

    const primaryValue = form.primary.trim();
    if (!primaryValue) {
      toast.error(`${primaryLabel} is required`);
      return;
    }

    try {
      const payload = {
        primary: primaryValue,
        secondary: form.secondary.trim(),
        imageFile: form.imageFile,
      };

      if (editingId) {
        await onUpdate(editingId, payload);
        toast.success(`${title.slice(0, -1)} updated successfully`);
      } else {
        await onCreate(payload);
        toast.success(`${title.slice(0, -1)} added successfully`);
      }

      resetForm();
    } catch (error) {
      toast.error(getErrorMessage(error));
    }
  };

  const handleDeactivateClick = async () => {
    if (!canManage || isPlayback) return;
    if (!deactivateConfirm) return;

    setDeactivateLoading(true);
    try {
      await onDeactivate(deactivateConfirm);
      toast.success(`${title.slice(0, -1)} deactivated successfully`);
      setDeactivateConfirm(null);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setDeactivateLoading(false);
    }
  };

  const handleActivateClick = async () => {
    if (!canManage || isPlayback) return;
    if (!activateConfirm) return;

    setActivateLoading(true);
    try {
      await onActivate(activateConfirm);
      toast.success(`${title.slice(0, -1)} reactivated successfully`);
      setActivateConfirm(null);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setActivateLoading(false);
    }
  };

  const isProducer = title === "Producers";
  const secondaryLimit = title === "Directors" ? 2000 : title === "Genres" ? 500 : undefined;
  const formId = `${fieldsId}-form`;

  const getEntityIcon = () => {
    if (title === "Directors") return <Crown className="h-5 w-5" />;
    if (title === "Actors") return <Film className="h-5 w-5" />;
    if (title === "Producers") return <BriefcaseBusiness className="h-5 w-5" />;
    if (title === "Genres") return <Music className="h-5 w-5" />;
    return <Plus className="h-5 w-5" />;
  };

  const cropImage = async () => {
    const original = form.imageFile;
    if (!original) return;
    try {
      const bitmap = await createImageBitmap(original);
      try {
        const edge = Math.min(bitmap.width, bitmap.height);
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = Math.min(edge, 1024);
        const context = canvas.getContext("2d");
        if (!context) throw new Error("Image editor unavailable");
        context.drawImage(
          bitmap, (bitmap.width - edge) / 2, (bitmap.height - edge) / 2,
          edge, edge, 0, 0, canvas.width, canvas.height,
        );
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
        if (!blob || blob.size > 5 * 1024 * 1024) throw new Error("Cropped image is too large");
        const cropped = new File([blob], "profile-crop.png", { type: "image/png" });
        setForm((current) => current.imageFile === original ? { ...current, imageFile: cropped } : current);
        setImageError("");
      } finally {
        bitmap.close();
      }
    } catch {
      setImageError("Could not crop this image. You can upload the original or choose another image.");
    }
  };

  const entryForm = (
          <form
            id={formId}
            onSubmit={handleSubmit}
            className="border-y border-slate-100 bg-slate-50/70 px-6 py-5"
          >
            <div className="mb-4 flex items-center gap-2">
              <Plus className="h-4 w-4 text-slate-600" />
              <span className="text-sm font-semibold text-slate-700">
                {editingId ? "Edit entry" : "Add new entry"}
              </span>
            </div>

            <div className="grid gap-4 md:grid-cols-12">
              <div
                data-tutorial={`catalog-${tutorialSlug}-primary`}
                className={supportsImage ? "md:col-span-3" : "md:col-span-4"}
              >
                <label htmlFor={`${fieldsId}-name`} className="mb-2 block text-sm font-semibold text-slate-700">
                  {primaryLabel}
                </label>
                <input
                  id={`${fieldsId}-name`}
                  autoFocus
                  required
                  value={form.primary}
                  disabled={isPlayback}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      primary: event.target.value,
                    }))
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 placeholder-slate-500 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  placeholder={`e.g., ${
                    title === "Directors"
                      ? "Christopher Nolan"
                      : title === "Actors"
                        ? "Leonardo DiCaprio"
                        : title === "Producers"
                          ? "Ava DuVernay"
                        : "Action"
                  }`}
                />
              </div>

              <div
                data-tutorial={`catalog-${tutorialSlug}-secondary`}
                className={supportsImage ? "md:col-span-4" : "md:col-span-5"}
              >
                <label htmlFor={`${fieldsId}-details`} className="mb-2 block text-sm font-semibold text-slate-700">
                  {secondaryLabel}
                </label>
                <input
                  id={`${fieldsId}-details`}
                  type={isProducer ? "email" : "text"}
                  required={isProducer}
                  maxLength={secondaryLimit}
                  value={form.secondary}
                  disabled={isPlayback}
                  onChange={(event) =>
                    setForm((current) => ({
                      ...current,
                      secondary: event.target.value,
                    }))
                  }
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-800 placeholder-slate-500 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20"
                  placeholder={isProducer ? "producer@example.com" : `Optional ${secondaryLabel.toLowerCase()}`}
                />
              </div>

              {supportsImage && (
                <div
                  data-tutorial={`catalog-${tutorialSlug}-image`}
                  className="md:col-span-3"
                >
                  <label htmlFor={`${fieldsId}-image`} className="mb-2 block text-sm font-semibold text-slate-700">
                    Profile Image
                  </label>
                  <div className="relative">
                    <input
                      id={`${fieldsId}-image`}
                      type="file"
                      disabled={isPlayback}
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(event) => {
                        const selected = event.target.files?.[0] || null;
                        setImageError("");
                        if (selected && (
                          !["image/png", "image/jpeg", "image/webp"].includes(selected.type)
                          || selected.size > 5 * 1024 * 1024
                        )) {
                          event.currentTarget.value = "";
                          setImageError("Choose a JPG, PNG, or WEBP image up to 5 MB.");
                          setForm((current) => ({ ...current, imageFile: null }));
                          return;
                        }
                        setForm((current) => ({
                          ...current,
                          imageFile: selected,
                        }));
                      }}
                      className="block w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700 file:mr-2 file:rounded-md file:border-0 file:bg-blue-100 file:px-2 file:py-1 file:text-xs file:font-medium file:text-blue-700"
                    />
                  </div>
                  <p className="mt-2 text-xs text-slate-500">
                    JPG, PNG, or WEBP • Max 5MB
                  </p>

                  {imageError && <p role="alert" className="mt-2 text-xs text-red-700">{imageError}</p>}
                  {localImagePreview && (
                    <div className="mt-3 flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50/50 p-3">
                      <img
                        src={localImagePreview}
                        alt="Selected preview"
                        c