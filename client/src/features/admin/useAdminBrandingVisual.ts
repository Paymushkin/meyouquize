import type { BrandThemeId, PublicViewPayload } from "@meyouquize/shared";
import { getBrandThemePatchForTheme } from "../branding/applyBrandThemeVisual";
import { useBrandingEditorState } from "../branding/useBrandingEditorState";
import { useCallback, type MutableRefObject } from "react";
import type { PublicViewSetPatch } from "../../publicViewContract";
import type { AdminBrandingTileSetters } from "./applyAdminBrandingVisualFromPublicView";

type EmitBrandingPatch = (patch: PublicViewSetPatch) => void;

type TileBrandSettersRef = MutableRefObject<AdminBrandingTileSetters>;

type Params = {
  emitBrandingPatchRef: MutableRefObject<EmitBrandingPatch>;
  tileBrandSettersRef: TileBrandSettersRef;
};

export function useAdminBrandingVisual({ emitBrandingPatchRef, tileBrandSettersRef }: Params) {
  const editor = useBrandingEditorState();

  const applyFromPublicView = useCallback(
    (pv: PublicViewPayload) => {
      editor.applyFromPublicView(pv, tileBrandSettersRef.current);
    },
    [editor.applyFromPublicView, tileBrandSettersRef],
  );

  const handleBrandThemeChange = useCallback(
    (theme: BrandThemeId) => {
      if (theme === editor.brandTheme) return;
      editor.applyBrandThemeLocally(theme);
      emitBrandingPatchRef.current(getBrandThemePatchForTheme(theme));
    },
    [editor, emitBrandingPatchRef],
  );

  return {
    projectorBackground: editor.projectorBackground,
    setProjectorBackground: editor.setProjectorBackground,
    cloudQuestionColor: editor.cloudQuestionColor,
    setCloudQuestionColor: editor.setCloudQuestionColor,
    cloudTagColors: editor.cloudTagColors,
    setCloudTagColors: editor.setCloudTagColors,
    cloudTopTagColor: editor.cloudTopTagColor,
    setCloudTopTagColor: editor.setCloudTopTagColor,
    cloudCorrectTagColor: editor.cloudCorrectTagColor,
    setCloudCorrectTagColor: editor.setCloudCorrectTagColor,
    cloudDensity: editor.cloudDensity,
    setCloudDensity: editor.setCloudDensity,
    cloudTagPadding: editor.cloudTagPadding,
    setCloudTagPadding: editor.setCloudTagPadding,
    cloudSpiral: editor.cloudSpiral,
    setCloudSpiral: editor.setCloudSpiral,
    cloudAnimationStrength: editor.cloudAnimationStrength,
    setCloudAnimationStrength: editor.setCloudAnimationStrength,
    voteQuestionTextColor: editor.voteQuestionTextColor,
    setVoteQuestionTextColor: editor.setVoteQuestionTextColor,
    voteOptionTextColor: editor.voteOptionTextColor,
    setVoteOptionTextColor: editor.setVoteOptionTextColor,
    voteOptionBorderColor: editor.voteOptionBorderColor,
    setVoteOptionBorderColor: editor.setVoteOptionBorderColor,
    voteProgressTrackColor: editor.voteProgressTrackColor,
    setVoteProgressTrackColor: editor.setVoteProgressTrackColor,
    voteProgressBarColor: editor.voteProgressBarColor,
    setVoteProgressBarColor: editor.setVoteProgressBarColor,
    geoPollMarkerColor: editor.geoPollMarkerColor,
    setGeoPollMarkerColor: editor.setGeoPollMarkerColor,
    geoPollRegionFillIdle: editor.geoPollRegionFillIdle,
    setGeoPollRegionFillIdle: editor.setGeoPollRegionFillIdle,
    geoPollRegionFillVoted: editor.geoPollRegionFillVoted,
    setGeoPollRegionFillVoted: editor.setGeoPollRegionFillVoted,
    geoPollRegionStrokeIdle: editor.geoPollRegionStrokeIdle,
    setGeoPollRegionStrokeIdle: editor.setGeoPollRegionStrokeIdle,
    geoPollRegionStrokeVoted: editor.geoPollRegionStrokeVoted,
    setGeoPollRegionStrokeVoted: editor.setGeoPollRegionStrokeVoted,
    geoPollRegionHeatScale: editor.geoPollRegionHeatScale,
    setGeoPollRegionHeatScale: editor.setGeoPollRegionHeatScale,
    geoPollScreenBackground: editor.geoPollScreenBackground,
    setGeoPollScreenBackground: editor.setGeoPollScreenBackground,
    playerVoteOptionTextColor: editor.playerVoteOptionTextColor,
    setPlayerVoteOptionTextColor: editor.setPlayerVoteOptionTextColor,
    playerVoteProgressTrackColor: editor.playerVoteProgressTrackColor,
    setPlayerVoteProgressTrackColor: editor.setPlayerVoteProgressTrackColor,
    playerVoteProgressBarColor: editor.playerVoteProgressBarColor,
    setPlayerVoteProgressBarColor: editor.setPlayerVoteProgressBarColor,
    networkingProfileBackgroundColor: editor.networkingProfileBackgroundColor,
    setNetworkingProfileBackgroundColor: editor.setNetworkingProfileBackgroundColor,
    networkingProfileTextColor: editor.networkingProfileTextColor,
    setNetworkingProfileTextColor: editor.setNetworkingProfileTextColor,
    networkingProjectorIconColor: editor.networkingProjectorIconColor,
    setNetworkingProjectorIconColor: editor.setNetworkingProjectorIconColor,
    networkingNavIconColor: editor.networkingNavIconColor,
    setNetworkingNavIconColor: editor.setNetworkingNavIconColor,
    brandPrimaryColor: editor.brandPrimaryColor,
    setBrandPrimaryColor: editor.setBrandPrimaryColor,
    brandAccentColor: editor.brandAccentColor,
    setBrandAccentColor: editor.setBrandAccentColor,
    brandSurfaceColor: editor.brandSurfaceColor,
    setBrandSurfaceColor: editor.setBrandSurfaceColor,
    brandTextColor: editor.brandTextColor,
    setBrandTextColor: editor.setBrandTextColor,
    brandInputTextColor: editor.brandInputTextColor,
    setBrandInputTextColor: editor.setBrandInputTextColor,
    brandFontFamily: editor.brandFontFamily,
    setBrandFontFamily: editor.setBrandFontFamily,
    brandFontUrl: editor.brandFontUrl,
    setBrandFontUrl: editor.setBrandFontUrl,
    brandFontUrls: editor.brandFontUrls,
    setBrandFontUrls: editor.setBrandFontUrls,
    projectorQuestionFontFamily: editor.projectorQuestionFontFamily,
    setProjectorQuestionFontFamily: editor.setProjectorQuestionFontFamily,
    projectorQuestionFontUrl: editor.projectorQuestionFontUrl,
    setProjectorQuestionFontUrl: editor.setProjectorQuestionFontUrl,
    projectorQuestionFontUrls: editor.projectorQuestionFontUrls,
    setProjectorQuestionFontUrls: editor.setProjectorQuestionFontUrls,
    brandLogoUrl: editor.brandLogoUrl,
    setBrandLogoUrl: editor.setBrandLogoUrl,
    brandPlayerBackgroundImageUrl: editor.brandPlayerBackgroundImageUrl,
    setBrandPlayerBackgroundImageUrl: editor.setBrandPlayerBackgroundImageUrl,
    brandPlayerBackgroundAnchor: editor.brandPlayerBackgroundAnchor,
    setBrandPlayerBackgroundAnchor: editor.setBrandPlayerBackgroundAnchor,
    brandProjectorBackgroundImageUrl: editor.brandProjectorBackgroundImageUrl,
    setBrandProjectorBackgroundImageUrl: editor.setBrandProjectorBackgroundImageUrl,
    brandProjectorBackgroundAnchor: editor.brandProjectorBackgroundAnchor,
    setBrandProjectorBackgroundAnchor: editor.setBrandProjectorBackgroundAnchor,
    brandBodyBackgroundColor: editor.brandBodyBackgroundColor,
    setBrandBodyBackgroundColor: editor.setBrandBodyBackgroundColor,
    brandTheme: editor.brandTheme,
    setBrandTheme: editor.setBrandTheme,
    projectorJoinQrVisible: editor.projectorJoinQrVisible,
    setProjectorJoinQrVisible: editor.setProjectorJoinQrVisible,
    projectorBrowserZoom: editor.projectorBrowserZoom,
    setProjectorBrowserZoom: editor.setProjectorBrowserZoom,
    projectorContentMaxWidthPx: editor.projectorContentMaxWidthPx,
    setProjectorContentMaxWidthPx: editor.setProjectorContentMaxWidthPx,
    projectorJoinQrOverlayVisible: editor.projectorJoinQrOverlayVisible,
    setProjectorJoinQrOverlayVisible: editor.setProjectorJoinQrOverlayVisible,
    projectorJoinQrText: editor.projectorJoinQrText,
    setProjectorJoinQrText: editor.setProjectorJoinQrText,
    projectorJoinQrTextColor: editor.projectorJoinQrTextColor,
    setProjectorJoinQrTextColor: editor.setProjectorJoinQrTextColor,
    projectorJoinQrOverlaySizePx: editor.projectorJoinQrOverlaySizePx,
    setProjectorJoinQrOverlaySizePx: editor.setProjectorJoinQrOverlaySizePx,
    projectorJoinQrOverlayInsetVerticalPx: editor.projectorJoinQrOverlayInsetVerticalPx,
    setProjectorJoinQrOverlayInsetVerticalPx: editor.setProjectorJoinQrOverlayInsetVerticalPx,
    projectorJoinQrOverlayInsetHorizontalPx: editor.projectorJoinQrOverlayInsetHorizontalPx,
    setProjectorJoinQrOverlayInsetHorizontalPx: editor.setProjectorJoinQrOverlayInsetHorizontalPx,
    projectorJoinQrOverlayCorner: editor.projectorJoinQrOverlayCorner,
    setProjectorJoinQrOverlayCorner: editor.setProjectorJoinQrOverlayCorner,
    applyFromPublicView,
    handleBrandThemeChange,
    applyFromEventThemeBranding: editor.applyFromEventThemeBranding,
    applyBrandThemeLocally: editor.applyBrandThemeLocally,
    brandThemeVisualSetters: editor.brandThemeVisualSetters,
  };
}
