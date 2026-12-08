import type {
  BrandBackgroundAnchor,
  BrandThemeId,
  GeoPollRegionHeatScale,
} from "@meyouquize/shared";
import {
  DEFAULT_BRAND_PLAYER_BACKGROUND_ANCHOR,
  DEFAULT_BRAND_PROJECTOR_BACKGROUND_ANCHOR,
  DEFAULT_GEO_POLL_REGION_HEAT_SCALE,
  DEFAULT_PROJECTOR_BROWSER_ZOOM,
  DEFAULT_PROJECTOR_CONTENT_MAX_WIDTH_PX,
  DEFAULT_PROJECTOR_JOIN_QR_OVERLAY_CORNER,
  DEFAULT_PROJECTOR_JOIN_QR_OVERLAY_INSET_VERTICAL_PX,
  DEFAULT_PROJECTOR_JOIN_QR_OVERLAY_INSET_HORIZONTAL_PX,
  DEFAULT_PROJECTOR_JOIN_QR_OVERLAY_SIZE_PX,
  DEFAULT_PROJECTOR_JOIN_QR_OVERLAY_VISIBLE,
  DEFAULT_PROJECTOR_JOIN_QR_TEXT,
  DEFAULT_PROJECTOR_JOIN_QR_TEXT_COLOR,
  DEFAULT_PROJECTOR_JOIN_QR_VISIBLE,
  clampProjectorBrowserZoom,
  clampProjectorContentMaxWidthPx,
  normalizePublicViewState,
  type ProjectorJoinQrOverlayCorner,
} from "@meyouquize/shared";
import { useCallback, useMemo, useRef, useState } from "react";
import type { PublicViewPayload } from "../../publicViewContract";
import {
  applyBrandThemeVisualSetters,
  getBrandThemePatchForTheme,
  type BrandThemeVisualSetters,
} from "./applyBrandThemeVisual";
import {
  applyAdminBrandingVisualFromPublicView,
  type AdminBrandingVisualSetters,
  type AdminBrandingQrSetters,
  type AdminBrandingTileSetters,
} from "../admin/applyAdminBrandingVisualFromPublicView";
import {
  applyEventThemeBrandingFromPublicView,
  applyEventThemeBrandingToSetters,
  brandingEditorStateToEventThemeBranding,
} from "./applyEventThemeBranding";
import type { EventThemeBranding } from "@meyouquize/shared";

export function useBrandingEditorState() {
  const [projectorBackground, setProjectorBackground] = useState("#7c5acb");
  const [cloudQuestionColor, setCloudQuestionColor] = useState("#1f1f1f");
  const [cloudTagColors, setCloudTagColors] = useState<string[]>([
    "#1f1f1f",
    "#1976d2",
    "#2e7d32",
    "#ef6c00",
    "#6a1b9a",
  ]);
  const [cloudTopTagColor, setCloudTopTagColor] = useState("#d32f2f");
  const [cloudCorrectTagColor, setCloudCorrectTagColor] = useState("#2e7d32");
  const [cloudDensity, setCloudDensity] = useState(60);
  const [cloudTagPadding, setCloudTagPadding] = useState(5);
  const [cloudSpiral, setCloudSpiral] = useState<"archimedean" | "rectangular">("archimedean");
  const [cloudAnimationStrength, setCloudAnimationStrength] = useState(30);
  const [voteQuestionTextColor, setVoteQuestionTextColor] = useState("#1f1f1f");
  const [voteOptionTextColor, setVoteOptionTextColor] = useState("#1f1f1f");
  const [voteOptionBorderColor, setVoteOptionBorderColor] = useState("rgba(255,255,255,0.4)");
  const [voteProgressTrackColor, setVoteProgressTrackColor] = useState("#e3e3e3");
  const [voteProgressBarColor, setVoteProgressBarColor] = useState("#1976d2");
  const [geoPollMarkerColor, setGeoPollMarkerColor] = useState("#F0B429");
  const [geoPollRegionFillIdle, setGeoPollRegionFillIdle] = useState("#323232");
  const [geoPollRegionFillVoted, setGeoPollRegionFillVoted] = useState("#5d5d5d");
  const [geoPollRegionStrokeIdle, setGeoPollRegionStrokeIdle] = useState("#4a4a4a");
  const [geoPollRegionStrokeVoted, setGeoPollRegionStrokeVoted] = useState("#ffffff");
  const [geoPollRegionHeatScale, setGeoPollRegionHeatScale] = useState<GeoPollRegionHeatScale>(
    DEFAULT_GEO_POLL_REGION_HEAT_SCALE,
  );
  const [geoPollScreenBackground, setGeoPollScreenBackground] = useState("#111111");
  const [playerVoteOptionTextColor, setPlayerVoteOptionTextColor] = useState("#ffffff");
  const [playerVoteProgressTrackColor, setPlayerVoteProgressTrackColor] = useState("#6a5600");
  const [playerVoteProgressBarColor, setPlayerVoteProgressBarColor] = useState("#F3F722");
  const [networkingProfileBackgroundColor, setNetworkingProfileBackgroundColor] =
    useState("#ffffff");
  const [networkingProfileTextColor, setNetworkingProfileTextColor] = useState("#111111");
  const [networkingProjectorIconColor, setNetworkingProjectorIconColor] = useState("#7c5acb");
  const [networkingNavIconColor, setNetworkingNavIconColor] = useState("#1976d2");
  const [brandPrimaryColor, setBrandPrimaryColor] = useState("#7c5acb");
  const [brandAccentColor, setBrandAccentColor] = useState("#1976d2");
  const [brandSurfaceColor, setBrandSurfaceColor] = useState("#ffffff");
  const [brandTextColor, setBrandTextColor] = useState("#1f1f1f");
  const [brandInputTextColor, setBrandInputTextColor] = useState("#ffffff");
  const [brandFontFamily, setBrandFontFamily] = useState("Jost, Arial, sans-serif");
  const [brandFontUrl, setBrandFontUrl] = useState("");
  const [brandFontUrls, setBrandFontUrls] = useState<string[]>([]);
  const [projectorQuestionFontFamily, setProjectorQuestionFontFamily] = useState("");
  const [projectorQuestionFontUrl, setProjectorQuestionFontUrl] = useState("");
  const [projectorQuestionFontUrls, setProjectorQuestionFontUrls] = useState<string[]>([]);
  const [brandLogoUrl, setBrandLogoUrl] = useState("");
  const [brandPlayerBackgroundImageUrl, setBrandPlayerBackgroundImageUrl] = useState("");
  const [brandPlayerBackgroundAnchor, setBrandPlayerBackgroundAnchor] =
    useState<BrandBackgroundAnchor>(DEFAULT_BRAND_PLAYER_BACKGROUND_ANCHOR);
  const [brandProjectorBackgroundImageUrl, setBrandProjectorBackgroundImageUrl] = useState("");
  const [brandProjectorBackgroundAnchor, setBrandProjectorBackgroundAnchor] =
    useState<BrandBackgroundAnchor>(DEFAULT_BRAND_PROJECTOR_BACKGROUND_ANCHOR);
  const [brandBodyBackgroundColor, setBrandBodyBackgroundColor] = useState("#000000");
  const [brandTheme, setBrandTheme] = useState<BrandThemeId>("default");
  const [projectorJoinQrVisible, setProjectorJoinQrVisible] = useState(
    DEFAULT_PROJECTOR_JOIN_QR_VISIBLE,
  );
  const [projectorJoinQrOverlayVisible, setProjectorJoinQrOverlayVisible] = useState(
    DEFAULT_PROJECTOR_JOIN_QR_OVERLAY_VISIBLE,
  );
  const [projectorJoinQrText, setProjectorJoinQrText] = useState(DEFAULT_PROJECTOR_JOIN_QR_TEXT);
  const [projectorJoinQrTextColor, setProjectorJoinQrTextColor] = useState(
    DEFAULT_PROJECTOR_JOIN_QR_TEXT_COLOR,
  );
  const [projectorJoinQrOverlaySizePx, setProjectorJoinQrOverlaySizePx] = useState(
    DEFAULT_PROJECTOR_JOIN_QR_OVERLAY_SIZE_PX,
  );
  const [projectorJoinQrOverlayInsetVerticalPx, setProjectorJoinQrOverlayInsetVerticalPx] =
    useState(DEFAULT_PROJECTOR_JOIN_QR_OVERLAY_INSET_VERTICAL_PX);
  const [projectorJoinQrOverlayInsetHorizontalPx, setProjectorJoinQrOverlayInsetHorizontalPx] =
    useState(DEFAULT_PROJECTOR_JOIN_QR_OVERLAY_INSET_HORIZONTAL_PX);
  const [projectorJoinQrOverlayCorner, setProjectorJoinQrOverlayCorner] =
    useState<ProjectorJoinQrOverlayCorner>(DEFAULT_PROJECTOR_JOIN_QR_OVERLAY_CORNER);
  const [projectorBrowserZoom, setProjectorBrowserZoom] = useState(DEFAULT_PROJECTOR_BROWSER_ZOOM);
  const [projectorContentMaxWidthPx, setProjectorContentMaxWidthPx] = useState(
    DEFAULT_PROJECTOR_CONTENT_MAX_WIDTH_PX,
  );
  const [speakerTileBackgroundColor, setSpeakerTileBackgroundColor] = useState("#1976d2");
  const [speakerTileTextColor, setSpeakerTileTextColor] = useState("#ffffff");
  const [programTileBackgroundColor, setProgramTileBackgroundColor] = useState("#ffffff");
  const [programTileTextColor, setProgramTileTextColor] = useState("#1f1f1f");

  const visualSettersRef = useRef<AdminBrandingVisualSetters>({
    setProjectorBackground,
    setCloudQuestionColor,
    setCloudTagColors,
    setCloudTopTagColor,
    setCloudCorrectTagColor,
    setCloudDensity,
    setCloudTagPadding,
    setCloudSpiral,
    setCloudAnimationStrength,
    setVoteQuestionTextColor,
    setVoteOptionTextColor,
    setVoteOptionBorderColor,
    setVoteProgressTrackColor,
    setVoteProgressBarColor,
    setGeoPollMarkerColor,
    setGeoPollRegionFillIdle,
    setGeoPollRegionFillVoted,
    setGeoPollRegionStrokeIdle,
    setGeoPollRegionStrokeVoted,
    setGeoPollRegionHeatScale,
    setGeoPollScreenBackground,
    setPlayerVoteOptionTextColor,
    setPlayerVoteProgressTrackColor,
    setPlayerVoteProgressBarColor,
    setNetworkingProfileBackgroundColor,
    setNetworkingProfileTextColor,
    setNetworkingProjectorIconColor,
    setNetworkingNavIconColor,
    setBrandPrimaryColor,
    setBrandAccentColor,
    setBrandSurfaceColor,
    setBrandTextColor,
    setBrandInputTextColor,
    setBrandFontFamily,
    setBrandFontUrl,
    setBrandFontUrls,
    setProjectorQuestionFontFamily,
    setProjectorQuestionFontUrl,
    setProjectorQuestionFontUrls,
    setBrandLogoUrl,
    setBrandPlayerBackgroundImageUrl,
    setBrandPlayerBackgroundAnchor,
    setBrandProjectorBackgroundImageUrl,
    setBrandProjectorBackgroundAnchor,
    setBrandBodyBackgroundColor,
    setBrandTheme,
  });
  visualSettersRef.current = {
    setProjectorBackground,
    setCloudQuestionColor,
    setCloudTagColors,
    setCloudTopTagColor,
    setCloudCorrectTagColor,
    setCloudDensity,
    setCloudTagPadding,
    setCloudSpiral,
    setCloudAnimationStrength,
    setVoteQuestionTextColor,
    setVoteOptionTextColor,
    setVoteOptionBorderColor,
    setVoteProgressTrackColor,
    setVoteProgressBarColor,
    setGeoPollMarkerColor,
    setGeoPollRegionFillIdle,
    setGeoPollRegionFillVoted,
    setGeoPollRegionStrokeIdle,
    setGeoPollRegionStrokeVoted,
    setGeoPollRegionHeatScale,
    setGeoPollScreenBackground,
    setPlayerVoteOptionTextColor,
    setPlayerVoteProgressTrackColor,
    setPlayerVoteProgressBarColor,
    setNetworkingProfileBackgroundColor,
    setNetworkingProfileTextColor,
    setNetworkingProjectorIconColor,
    setNetworkingNavIconColor,
    setBrandPrimaryColor,
    setBrandAccentColor,
    setBrandSurfaceColor,
    setBrandTextColor,
    setBrandInputTextColor,
    setBrandFontFamily,
    setBrandFontUrl,
    setBrandFontUrls,
    setProjectorQuestionFontFamily,
    setProjectorQuestionFontUrl,
    setProjectorQuestionFontUrls,
    setBrandLogoUrl,
    setBrandPlayerBackgroundImageUrl,
    setBrandPlayerBackgroundAnchor,
    setBrandProjectorBackgroundImageUrl,
    setBrandProjectorBackgroundAnchor,
    setBrandBodyBackgroundColor,
    setBrandTheme,
  };

  const qrSettersRef = useRef<AdminBrandingQrSetters>({
    setProjectorJoinQrVisible,
    setProjectorJoinQrOverlayVisible,
    setProjectorJoinQrText,
    setProjectorJoinQrTextColor,
    setProjectorJoinQrOverlaySizePx,
    setProjectorJoinQrOverlayInsetVerticalPx,
    setProjectorJoinQrOverlayInsetHorizontalPx,
    setProjectorJoinQrOverlayCorner,
  });
  qrSettersRef.current = {
    setProjectorJoinQrVisible,
    setProjectorJoinQrOverlayVisible,
    setProjectorJoinQrText,
    setProjectorJoinQrTextColor,
    setProjectorJoinQrOverlaySizePx,
    setProjectorJoinQrOverlayInsetVerticalPx,
    setProjectorJoinQrOverlayInsetHorizontalPx,
    setProjectorJoinQrOverlayCorner,
  };

  const tileSettersRef = useRef<AdminBrandingTileSetters>({
    setSpeakerTileBackgroundColor,
    setSpeakerTileTextColor,
    setProgramTileBackgroundColor,
    setProgramTileTextColor,
  });
  tileSettersRef.current = {
    setSpeakerTileBackgroundColor,
    setSpeakerTileTextColor,
    setProgramTileBackgroundColor,
    setProgramTileTextColor,
  };

  const brandThemeVisualSetters = useMemo((): BrandThemeVisualSetters => {
    return {
      setProjectorBackground,
      setVoteQuestionTextColor,
      setVoteOptionTextColor,
      setVoteProgressTrackColor,
      setVoteProgressBarColor,
      setPlayerVoteOptionTextColor,
      setPlayerVoteProgressTrackColor,
      setPlayerVoteProgressBarColor,
      setNetworkingProjectorIconColor,
      setNetworkingNavIconColor,
      setBrandPrimaryColor,
      setBrandAccentColor,
      setBrandSurfaceColor,
      setBrandTextColor,
      setBrandInputTextColor,
      setBrandFontFamily,
      setBrandFontUrl,
      setBrandLogoUrl,
      setBrandPlayerBackgroundImageUrl,
      setBrandPlayerBackgroundAnchor,
      setBrandProjectorBackgroundImageUrl,
      setBrandProjectorBackgroundAnchor,
      setBrandBodyBackgroundColor,
      setSpeakerTileBackgroundColor,
      setSpeakerTileTextColor,
      setProgramTileBackgroundColor,
      setProgramTileTextColor,
    };
  }, [
    setProjectorBackground,
    setVoteQuestionTextColor,
    setVoteOptionTextColor,
    setVoteProgressTrackColor,
    setVoteProgressBarColor,
    setPlayerVoteOptionTextColor,
    setPlayerVoteProgressTrackColor,
    setPlayerVoteProgressBarColor,
    setNetworkingProjectorIconColor,
    setNetworkingNavIconColor,
    setBrandPrimaryColor,
    setBrandAccentColor,
    setBrandSurfaceColor,
    setBrandTextColor,
    setBrandInputTextColor,
    setBrandFontFamily,
    setBrandFontUrl,
    setBrandFontUrls,
    setBrandLogoUrl,
    setBrandPlayerBackgroundImageUrl,
    setBrandPlayerBackgroundAnchor,
    setBrandProjectorBackgroundImageUrl,
    setBrandProjectorBackgroundAnchor,
    setBrandBodyBackgroundColor,
    setSpeakerTileBackgroundColor,
    setSpeakerTileTextColor,
    setProgramTileBackgroundColor,
    setProgramTileTextColor,
  ]);

  const applyFromPublicView = useCallback(
    (pv: PublicViewPayload, tileSetters?: AdminBrandingTileSetters) => {
      applyAdminBrandingVisualFromPublicView(pv, visualSettersRef.current, {
        qrSetters: qrSettersRef.current,
        tileSetters: tileSetters ?? tileSettersRef.current,
      });
      setProjectorBrowserZoom(
        clampProjectorBrowserZoom(normalizePublicViewState(pv).projectorBrowserZoom),
      );
      setProjectorContentMaxWidthPx(
        clampProjectorContentMaxWidthPx(normalizePublicViewState(pv).projectorContentMaxWidthPx),
      );
    },
    [],
  );

  const applyFromEventThemeBranding = useCallback((branding: EventThemeBranding) => {
    applyEventThemeBrandingToSetters(branding, {
      ...visualSettersRef.current,
      ...qrSettersRef.current,
      ...tileSettersRef.current,
    });
  }, []);

  const applyBrandThemeLocally = useCallback(
    (theme: BrandThemeId) => {
      if (theme === brandTheme) return;
      const patch = getBrandThemePatchForTheme(theme);
      setBrandTheme(theme);
      applyBrandThemeVisualSetters(patch, brandThemeVisualSetters);
    },
    [brandTheme, brandThemeVisualSetters],
  );

  const toEventThemeBranding = useCallback((): EventThemeBranding => {
    return brandingEditorStateToEventThemeBranding({
      projectorBackground,
      cloudQuestionColor,
      cloudTagColors,
      cloudTopTagColor,
      cloudCorrectTagColor,
      cloudDensity,
      cloudTagPadding,
      cloudSpiral,
      cloudAnimationStrength,
      voteQuestionTextColor,
      voteOptionTextColor,
      voteOptionBorderColor,
      voteProgressTrackColor,
      voteProgressBarColor,
      geoPollMarkerColor,
      geoPollRegionFillIdle,
      geoPollRegionFillVoted,
      geoPollRegionStrokeIdle,
      geoPollRegionStrokeVoted,
      geoPollRegionHeatScale,
      geoPollScreenBackground,
      playerVoteOptionTextColor,
      playerVoteProgressTrackColor,
      playerVoteProgressBarColor,
      networkingProfileBackgroundColor,
      networkingProfileTextColor,
      networkingProjectorIconColor,
      networkingNavIconColor,
      brandPrimaryColor,
      brandAccentColor,
      brandSurfaceColor,
      brandTextColor,
      brandInputTextColor,
      brandFontFamily,
      brandFontUrl,
      brandFontUrls,
      projectorQuestionFontFamily,
      projectorQuestionFontUrl,
      projectorQuestionFontUrls,
      brandLogoUrl,
      brandPlayerBackgroundImageUrl,
      brandPlayerBackgroundAnchor,
      brandProjectorBackgroundImageUrl,
      brandProjectorBackgroundAnchor,
      brandBodyBackgroundColor,
      brandTheme,
      projectorJoinQrVisible,
      projectorJoinQrOverlayVisible,
      projectorJoinQrText,
      projectorJoinQrTextColor,
      projectorJoinQrOverlaySizePx,
      projectorJoinQrOverlayInsetVerticalPx,
      projectorJoinQrOverlayInsetHorizontalPx,
      projectorJoinQrOverlayCorner,
      speakerTileBackgroundColor,
      speakerTileTextColor,
      programTileBackgroundColor,
      programTileTextColor,
    });
  }, [
    projectorBackground,
    cloudQuestionColor,
    cloudTagColors,
    cloudTopTagColor,
    cloudCorrectTagColor,
    cloudDensity,
    cloudTagPadding,
    cloudSpiral,
    cloudAnimationStrength,
    voteQuestionTextColor,
    voteOptionTextColor,
    voteOptionBorderColor,
    voteProgressTrackColor,
    voteProgressBarColor,
    geoPollMarkerColor,
    geoPollRegionFillIdle,
    geoPollRegionFillVoted,
    geoPollRegionStrokeIdle,
    geoPollRegionStrokeVoted,
    geoPollRegionHeatScale,
    geoPollScreenBackground,
    playerVoteOptionTextColor,
    playerVoteProgressTrackColor,
    playerVoteProgressBarColor,
    networkingProfileBackgroundColor,
    networkingProfileTextColor,
    networkingProjectorIconColor,
    networkingNavIconColor,
    brandPrimaryColor,
    brandAccentColor,
    brandSurfaceColor,
    brandTextColor,
    brandInputTextColor,
    brandFontFamily,
    brandFontUrl,
    brandFontUrls,
    projectorQuestionFontFamily,
    projectorQuestionFontUrl,
    projectorQuestionFontUrls,
    brandLogoUrl,
    brandPlayerBackgroundImageUrl,
    brandPlayerBackgroundAnchor,
    brandProjectorBackgroundImageUrl,
    brandProjectorBackgroundAnchor,
    brandBodyBackgroundColor,
    brandTheme,
    projectorJoinQrVisible,
    projectorJoinQrOverlayVisible,
    projectorJoinQrText,
    projectorJoinQrTextColor,
    projectorJoinQrOverlaySizePx,
    projectorJoinQrOverlayInsetVerticalPx,
    projectorJoinQrOverlayInsetHorizontalPx,
    projectorJoinQrOverlayCorner,
    speakerTileBackgroundColor,
    speakerTileTextColor,
    programTileBackgroundColor,
    programTileTextColor,
  ]);

  return {
    projectorBackground,
    setProjectorBackground,
    cloudQuestionColor,
    setCloudQuestionColor,
    cloudTagColors,
    setCloudTagColors,
    cloudTopTagColor,
    setCloudTopTagColor,
    cloudCorrectTagColor,
    setCloudCorrectTagColor,
    cloudDensity,
    setCloudDensity,
    cloudTagPadding,
    setCloudTagPadding,
    cloudSpiral,
    setCloudSpiral,
    cloudAnimationStrength,
    setCloudAnimationStrength,
    voteQuestionTextColor,
    setVoteQuestionTextColor,
    voteOptionTextColor,
    setVoteOptionTextColor,
    voteOptionBorderColor,
    setVoteOptionBorderColor,
    voteProgressTrackColor,
    setVoteProgressTrackColor,
    voteProgressBarColor,
    setVoteProgressBarColor,
    geoPollMarkerColor,
    setGeoPollMarkerColor,
    geoPollRegionFillIdle,
    setGeoPollRegionFillIdle,
    geoPollRegionFillVoted,
    setGeoPollRegionFillVoted,
    geoPollRegionStrokeIdle,
    setGeoPollRegionStrokeIdle,
    geoPollRegionStrokeVoted,
    setGeoPollRegionStrokeVoted,
    geoPollRegionHeatScale,
    setGeoPollRegionHeatScale,
    geoPollScreenBackground,
    setGeoPollScreenBackground,
    playerVoteOptionTextColor,
    setPlayerVoteOptionTextColor,
    playerVoteProgressTrackColor,
    setPlayerVoteProgressTrackColor,
    playerVoteProgressBarColor,
    setPlayerVoteProgressBarColor,
    networkingProfileBackgroundColor,
    setNetworkingProfileBackgroundColor,
    networkingProfileTextColor,
    setNetworkingProfileTextColor,
    networkingProjectorIconColor,
    setNetworkingProjectorIconColor,
    networkingNavIconColor,
    setNetworkingNavIconColor,
    brandPrimaryColor,
    setBrandPrimaryColor,
    brandAccentColor,
    setBrandAccentColor,
    brandSurfaceColor,
    setBrandSurfaceColor,
    brandTextColor,
    setBrandTextColor,
    brandInputTextColor,
    setBrandInputTextColor,
    brandFontFamily,
    setBrandFontFamily,
    brandFontUrl,
    setBrandFontUrl,
    brandFontUrls,
    setBrandFontUrls,
    projectorQuestionFontFamily,
    setProjectorQuestionFontFamily,
    projectorQuestionFontUrl,
    setProjectorQuestionFontUrl,
    projectorQuestionFontUrls,
    setProjectorQuestionFontUrls,
    brandLogoUrl,
    setBrandLogoUrl,
    brandPlayerBackgroundImageUrl,
    setBrandPlayerBackgroundImageUrl,
    brandPlayerBackgroundAnchor,
    setBrandPlayerBackgroundAnchor,
    brandProjectorBackgroundImageUrl,
    setBrandProjectorBackgroundImageUrl,
    brandProjectorBackgroundAnchor,
    setBrandProjectorBackgroundAnchor,
    brandBodyBackgroundColor,
    setBrandBodyBackgroundColor,
    brandTheme,
    setBrandTheme,
    projectorJoinQrVisible,
    setProjectorJoinQrVisible,
    projectorJoinQrOverlayVisible,
    setProjectorJoinQrOverlayVisible,
    projectorJoinQrText,
    setProjectorJoinQrText,
    projectorJoinQrTextColor,
    setProjectorJoinQrTextColor,
    projectorJoinQrOverlaySizePx,
    setProjectorJoinQrOverlaySizePx,
    projectorJoinQrOverlayInsetVerticalPx,
    setProjectorJoinQrOverlayInsetVerticalPx,
    projectorJoinQrOverlayInsetHorizontalPx,
    setProjectorJoinQrOverlayInsetHorizontalPx,
    projectorJoinQrOverlayCorner,
    setProjectorJoinQrOverlayCorner,
    projectorBrowserZoom,
    setProjectorBrowserZoom,
    projectorContentMaxWidthPx,
    setProjectorContentMaxWidthPx,
    speakerTileBackgroundColor,
    setSpeakerTileBackgroundColor,
    speakerTileTextColor,
    setSpeakerTileTextColor,
    programTileBackgroundColor,
    setProgramTileBackgroundColor,
    programTileTextColor,
    setProgramTileTextColor,
    brandThemeVisualSetters,
    applyFromPublicView,
    applyFromEventThemeBranding,
    applyBrandThemeLocally,
    toEventThemeBranding,
    applyEventThemeBrandingFromPublicView,
  };
}
