import { useEffect, useMemo, useState } from "react";
import {
  DEFAULT_BRAND_PLAYER_BACKGROUND_ANCHOR,
  DEFAULT_NETWORKING_JOIN_FORM_COPY,
  DEFAULT_NETWORKING_JOIN_FORM_FIELDS,
  DEFAULT_NETWORKING_PLAYER_TAB,
  normalizeNetworkingJoinFormCopy,
  normalizeNetworkingJoinFormFields,
  normalizeNetworkingJoinFormMode,
  normalizeNetworkingPlayerTab,
  sanitizeBrandBackgroundAnchor,
  type BrandBackgroundAnchor,
  type NetworkingJoinFormCopy,
  type NetworkingJoinFormFields,
  type NetworkingJoinFormMode,
  type NetworkingPlayerTab,
} from "@meyouquize/shared";
import { API_BASE } from "../config";
import type { QuizState } from "../pages/quiz-play/types";
import { resolveClientAssetUrl } from "../utils/resolveClientAssetUrl";

const DEFAULT_BRAND_BODY_BG = "#000000";
const DEFAULT_BRAND_PRIMARY = "#7c5acb";
const DEFAULT_BRAND_ACCENT = "#F3F722";
const DEFAULT_BRAND_TEXT = "#111111";
const DEFAULT_BRAND_INPUT_TEXT = "#ffffff";

type Params = {
  slug: string;
  quiz: QuizState | null;
};

export function useQuizPlayMetaBranding({ slug, quiz }: Params) {
  const [quizTitle, setQuizTitle] = useState("");
  const [metaBrandPlayerBackgroundImageUrl, setMetaBrandPlayerBackgroundImageUrl] = useState("");
  const [metaBrandPlayerBackgroundAnchor, setMetaBrandPlayerBackgroundAnchor] =
    useState<BrandBackgroundAnchor>(DEFAULT_BRAND_PLAYER_BACKGROUND_ANCHOR);
  const [metaBrandBodyBackgroundColor, setMetaBrandBodyBackgroundColor] =
    useState(DEFAULT_BRAND_BODY_BG);
  const [metaBrandSurfaceColor, setMetaBrandSurfaceColor] = useState(DEFAULT_BRAND_BODY_BG);
  const [metaBrandPrimaryColor, setMetaBrandPrimaryColor] = useState(DEFAULT_BRAND_PRIMARY);
  const [metaBrandAccentColor, setMetaBrandAccentColor] = useState(DEFAULT_BRAND_ACCENT);
  const [metaBrandTextColor, setMetaBrandTextColor] = useState(DEFAULT_BRAND_TEXT);
  const [metaBrandInputTextColor, setMetaBrandInputTextColor] = useState(DEFAULT_BRAND_INPUT_TEXT);
  const [metaBrandLogoUrl, setMetaBrandLogoUrl] = useState("");
  const [metaBrandFontFamily, setMetaBrandFontFamily] = useState("");
  const [metaBrandFontUrl, setMetaBrandFontUrl] = useState("");
  const [metaBrandFontUrls, setMetaBrandFontUrls] = useState<string[]>([]);
  const [joinMetaLoaded, setJoinMetaLoaded] = useState(!slug);
  const [playerAutoJoinRandomNickname, setPlayerAutoJoinRandomNickname] = useState(false);
  const [networkingEnabled, setNetworkingEnabled] = useState(false);
  const [networkingJoinFormMode, setNetworkingJoinFormMode] =
    useState<NetworkingJoinFormMode>("interactive");
  const [networkingJoinFormFields, setNetworkingJoinFormFields] =
    useState<NetworkingJoinFormFields>({ ...DEFAULT_NETWORKING_JOIN_FORM_FIELDS });
  const [networkingJoinFormCopy, setNetworkingJoinFormCopy] = useState<NetworkingJoinFormCopy>({
    ...DEFAULT_NETWORKING_JOIN_FORM_COPY,
  });
  const [networkingDefaultTab, setNetworkingDefaultTab] = useState<NetworkingPlayerTab>(
    DEFAULT_NETWORKING_PLAYER_TAB,
  );

  useEffect(() => {
    document.title = quiz?.title?.trim() || "Квиз";
  }, [quiz?.title]);

  useEffect(() => {
    if (typeof quiz?.title === "string") {
      setQuizTitle(quiz.title);
    }
  }, [quiz?.title]);

  useEffect(() => {
    if (!slug) {
      setJoinMetaLoaded(true);
      return;
    }
    setJoinMetaLoaded(false);
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 8_000);
    void (async () => {
      try {
        const response = await fetch(`${API_BASE}/api/quiz/by-slug/${slug}/meta`, {
          signal: controller.signal,
        });
        if (!response.ok) return;
        const payload = (await response.json()) as {
          title?: string;
          brandPlayerBackgroundImageUrl?: string;
          brandPlayerBackgroundAnchor?: BrandBackgroundAnchor;
          brandBodyBackgroundColor?: string;
          brandSurfaceColor?: string;
          brandPrimaryColor?: string;
          brandAccentColor?: string;
          brandTextColor?: string;
          brandInputTextColor?: string;
          brandLogoUrl?: string;
          brandFontFamily?: string;
          brandFontUrl?: string;
          brandFontUrls?: string[];
          playerAutoJoinRandomNickname?: boolean;
          networkingEnabled?: boolean;
          networkingJoinFormMode?: NetworkingJoinFormMode | "simple" | "full";
          networkingJoinFormFields?: Partial<NetworkingJoinFormFields>;
          networkingJoinFormCopy?: Partial<NetworkingJoinFormCopy>;
          networkingDefaultTab?: NetworkingPlayerTab;
        };
        if (typeof payload.title === "string") {
          setQuizTitle(payload.title);
        }
        if (typeof payload.brandPlayerBackgroundImageUrl === "string") {
          setMetaBrandPlayerBackgroundImageUrl(payload.brandPlayerBackgroundImageUrl);
        }
        if (payload.brandPlayerBackgroundAnchor != null) {
          setMetaBrandPlayerBackgroundAnchor(
            sanitizeBrandBackgroundAnchor(
              payload.brandPlayerBackgroundAnchor,
              DEFAULT_BRAND_PLAYER_BACKGROUND_ANCHOR,
            ),
          );
        }
        if (
          typeof payload.brandBodyBackgroundColor === "string" &&
          payload.brandBodyBackgroundColor.trim()
        ) {
          setMetaBrandBodyBackgroundColor(payload.brandBodyBackgroundColor);
        }
        if (typeof payload.brandSurfaceColor === "string" && payload.brandSurfaceColor.trim()) {
          setMetaBrandSurfaceColor(payload.brandSurfaceColor);
        }
        if (typeof payload.brandPrimaryColor === "string" && payload.brandPrimaryColor.trim()) {
          setMetaBrandPrimaryColor(payload.brandPrimaryColor);
        }
        if (typeof payload.brandAccentColor === "string" && payload.brandAccentColor.trim()) {
          setMetaBrandAccentColor(payload.brandAccentColor);
        }
        if (typeof payload.brandTextColor === "string" && payload.brandTextColor.trim()) {
          setMetaBrandTextColor(payload.brandTextColor);
        }
        if (typeof payload.brandInputTextColor === "string" && payload.brandInputTextColor.trim()) {
          setMetaBrandInputTextColor(payload.brandInputTextColor);
        }
        if (typeof payload.brandLogoUrl === "string") {
          setMetaBrandLogoUrl(payload.brandLogoUrl);
        }
        if (typeof payload.brandFontFamily === "string" && payload.brandFontFamily.trim()) {
          setMetaBrandFontFamily(payload.brandFontFamily);
        }
        if (typeof payload.brandFontUrl === "string") {
          setMetaBrandFontUrl(payload.brandFontUrl);
        }
        if (Array.isArray(payload.brandFontUrls)) {
          setMetaBrandFontUrls(
            payload.brandFontUrls.filter((item): item is string => typeof item === "string"),
          );
        }
        if (typeof payload.playerAutoJoinRandomNickname === "boolean") {
          setPlayerAutoJoinRandomNickname(payload.playerAutoJoinRandomNickname);
        }
        if (typeof payload.networkingEnabled === "boolean") {
          setNetworkingEnabled(payload.networkingEnabled);
        }
        if (payload.networkingJoinFormMode !== undefined) {
          setNetworkingJoinFormMode(
            normalizeNetworkingJoinFormMode(payload.networkingJoinFormMode),
          );
        }
        if (payload.networkingJoinFormFields !== undefined) {
          setNetworkingJoinFormFields(
            normalizeNetworkingJoinFormFields(payload.networkingJoinFormFields),
          );
        }
        if (payload.networkingJoinFormCopy !== undefined) {
          setNetworkingJoinFormCopy(
            normalizeNetworkingJoinFormCopy(payload.networkingJoinFormCopy),
          );
        }
        if (payload.networkingDefaultTab !== undefined) {
          setNetworkingDefaultTab(normalizeNetworkingPlayerTab(payload.networkingDefaultTab));
        }
      } catch {
        // ignore network errors / abort, socket state can still provide title later
      } finally {
        window.clearTimeout(timeoutId);
        setJoinMetaLoaded(true);
      }
    })();
    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [slug]);

  useEffect(() => {
    if (typeof quiz?.playerAutoJoinRandomNickname === "boolean") {
      setPlayerAutoJoinRandomNickname(quiz.playerAutoJoinRandomNickname);
    }
  }, [quiz?.playerAutoJoinRandomNickname]);

  useEffect(() => {
    if (typeof quiz?.networkingEnabled === "boolean") {
      setNetworkingEnabled(quiz.networkingEnabled);
    }
  }, [quiz?.networkingEnabled]);

  useEffect(() => {
    if (quiz?.networkingJoinFormMode !== undefined) {
      setNetworkingJoinFormMode(normalizeNetworkingJoinFormMode(quiz.networkingJoinFormMode));
    }
  }, [quiz?.networkingJoinFormMode]);

  useEffect(() => {
    if (quiz?.networkingJoinFormFields !== undefined) {
      setNetworkingJoinFormFields(normalizeNetworkingJoinFormFields(quiz.networkingJoinFormFields));
    }
  }, [quiz?.networkingJoinFormFields]);

  useEffect(() => {
    if (quiz?.networkingJoinFormCopy !== undefined) {
      setNetworkingJoinFormCopy(normalizeNetworkingJoinFormCopy(quiz.networkingJoinFormCopy));
    }
  }, [quiz?.networkingJoinFormCopy]);

  useEffect(() => {
    if (quiz?.networkingDefaultTab !== undefined) {
      setNetworkingDefaultTab(normalizeNetworkingPlayerTab(quiz.networkingDefaultTab));
    }
  }, [quiz?.networkingDefaultTab]);

  useEffect(() => {
    if (typeof quiz?.brandPlayerBackgroundImageUrl === "string") {
      setMetaBrandPlayerBackgroundImageUrl(quiz.brandPlayerBackgroundImageUrl);
    }
    if (quiz?.brandPlayerBackgroundAnchor != null) {
      setMetaBrandPlayerBackgroundAnchor(
        sanitizeBrandBackgroundAnchor(
          quiz.brandPlayerBackgroundAnchor,
          DEFAULT_BRAND_PLAYER_BACKGROUND_ANCHOR,
        ),
      );
    }
    if (
      typeof quiz?.brandBodyBackgroundColor === "string" &&
      quiz.brandBodyBackgroundColor.trim()
    ) {
      setMetaBrandBodyBackgroundColor(quiz.brandBodyBackgroundColor);
    }
    if (typeof quiz?.brandSurfaceColor === "string" && quiz.brandSurfaceColor.trim()) {
      setMetaBrandSurfaceColor(quiz.brandSurfaceColor);
    }
    if (typeof quiz?.brandLogoUrl === "string") {
      setMetaBrandLogoUrl(quiz.brandLogoUrl);
    }
    if (typeof quiz?.brandFontFamily === "string" && quiz.brandFontFamily.trim()) {
      setMetaBrandFontFamily(quiz.brandFontFamily);
    }
    if (typeof quiz?.brandFontUrl === "string") {
      setMetaBrandFontUrl(quiz.brandFontUrl);
    }
    if (Array.isArray(quiz?.brandFontUrls)) {
      setMetaBrandFontUrls(quiz.brandFontUrls);
    }
  }, [
    quiz?.brandBodyBackgroundColor,
    quiz?.brandFontFamily,
    quiz?.brandFontUrl,
    quiz?.brandFontUrls,
    quiz?.brandLogoUrl,
    quiz?.brandPlayerBackgroundAnchor,
    quiz?.brandPlayerBackgroundImageUrl,
    quiz?.brandSurfaceColor,
  ]);

  const titleText = useMemo(
    () => quiz?.title?.trim() || quizTitle.trim(),
    [quiz?.title, quizTitle],
  );
  const brandPrimaryColor = useMemo(
    () => quiz?.brandPrimaryColor?.trim() || metaBrandPrimaryColor.trim() || DEFAULT_BRAND_PRIMARY,
    [metaBrandPrimaryColor, quiz?.brandPrimaryColor],
  );
  const brandPlayerBackgroundImageUrl = useMemo(() => {
    const raw =
      quiz != null
        ? (quiz.brandPlayerBackgroundImageUrl ?? "").trim()
        : metaBrandPlayerBackgroundImageUrl.trim();
    return raw ? resolveClientAssetUrl(raw) : "";
  }, [metaBrandPlayerBackgroundImageUrl, quiz]);
  const brandPlayerBackgroundAnchor = useMemo(
    () =>
      sanitizeBrandBackgroundAnchor(
        quiz?.brandPlayerBackgroundAnchor ?? metaBrandPlayerBackgroundAnchor,
        DEFAULT_BRAND_PLAYER_BACKGROUND_ANCHOR,
      ),
    [metaBrandPlayerBackgroundAnchor, quiz?.brandPlayerBackgroundAnchor],
  );
  const brandLogoUrl = useMemo(() => {
    const raw = quiz != null ? (quiz.brandLogoUrl ?? "").trim() : metaBrandLogoUrl.trim();
    return raw ? resolveClientAssetUrl(raw) : "";
  }, [metaBrandLogoUrl, quiz]);
  const brandBodyBackgroundColor = useMemo(
    () => quiz?.brandBodyBackgroundColor?.trim() || metaBrandBodyBackgroundColor,
    [metaBrandBodyBackgroundColor, quiz?.brandBodyBackgroundColor],
  );
  const brandSurfaceColor = useMemo(
    () =>
      quiz?.brandSurfaceColor?.trim() || metaBrandSurfaceColor.trim() || brandBodyBackgroundColor,
    [brandBodyBackgroundColor, metaBrandSurfaceColor, quiz?.brandSurfaceColor],
  );
  const brandTextColor = useMemo(
    () => quiz?.brandTextColor?.trim() || metaBrandTextColor.trim() || DEFAULT_BRAND_TEXT,
    [metaBrandTextColor, quiz?.brandTextColor],
  );
  const formTextColor = useMemo(
    () => quiz?.brandTextColor?.trim() || metaBrandTextColor.trim() || DEFAULT_BRAND_TEXT,
    [metaBrandTextColor, quiz?.brandTextColor],
  );
  const formBackgroundColor = useMemo(
    () => quiz?.brandAccentColor?.trim() || metaBrandAccentColor.trim() || DEFAULT_BRAND_ACCENT,
    [metaBrandAccentColor, quiz?.brandAccentColor],
  );
  const formInputTextColor = useMemo(
    () =>
      quiz?.brandInputTextColor?.trim() ||
      metaBrandInputTextColor.trim() ||
      DEFAULT_BRAND_INPUT_TEXT,
    [metaBrandInputTextColor, quiz?.brandInputTextColor],
  );
  const brandFontFamily = useMemo(
    () => quiz?.brandFontFamily?.trim() || metaBrandFontFamily.trim() || "Jost, Arial, sans-serif",
    [metaBrandFontFamily, quiz?.brandFontFamily],
  );
  const brandFontUrl = useMemo(
    () => quiz?.brandFontUrl?.trim() || metaBrandFontUrl.trim() || "",
    [metaBrandFontUrl, quiz?.brandFontUrl],
  );
  const brandFontUrls = useMemo(() => {
    if (Array.isArray(quiz?.brandFontUrls) && quiz.brandFontUrls.length > 0) {
      return quiz.brandFontUrls;
    }
    if (metaBrandFontUrls.length > 0) return metaBrandFontUrls;
    return brandFontUrl ? [brandFontUrl] : [];
  }, [brandFontUrl, metaBrandFontUrls, quiz?.brandFontUrls]);

  return {
    titleText,
    brandPrimaryColor,
    brandTextColor,
    formTextColor,
    formBackgroundColor,
    formInputTextColor,
    brandPlayerBackgroundImageUrl,
    brandPlayerBackgroundAnchor,
    brandBodyBackgroundColor,
    brandSurfaceColor,
    brandLogoUrl,
    brandFontFamily,
    brandFontUrl,
    brandFontUrls,
    joinMetaLoaded,
    playerAutoJoinRandomNickname,
    networkingEnabled,
    networkingJoinFormMode,
    networkingJoinFormFields,
    networkingJoinFormCopy,
    networkingDefaultTab,
  };
}
