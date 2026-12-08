import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Box,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import type { SxProps, Theme } from "@mui/material/styles";
import type { BrandBackgroundAnchor } from "@meyouquize/shared";
import type { PublicViewSetPatch } from "../../../publicViewContract";
import { BrandImageUploadTile } from "./BrandImageUploadTile";
import { CompactColorField } from "./CompactColorField";

type Props = {
  colorGridSx: SxProps<Theme>;
  brandPrimaryColor: string;
  setBrandPrimaryColor: (value: string) => void;
  brandAccentColor: string;
  setBrandAccentColor: (value: string) => void;
  brandSurfaceColor: string;
  setBrandSurfaceColor: (value: string) => void;
  brandTextColor: string;
  setBrandTextColor: (value: string) => void;
  brandInputTextColor: string;
  setBrandInputTextColor: (value: string) => void;
  brandLogoUrl: string;
  setBrandLogoUrl: (value: string) => void;
  brandPlayerBackgroundImageUrl: string;
  setBrandPlayerBackgroundImageUrl: (value: string) => void;
  brandPlayerBackgroundAnchor: BrandBackgroundAnchor;
  setBrandPlayerBackgroundAnchor: (value: BrandBackgroundAnchor) => void;
  brandProjectorBackgroundImageUrl: string;
  setBrandProjectorBackgroundImageUrl: (value: string) => void;
  brandProjectorBackgroundAnchor: BrandBackgroundAnchor;
  setBrandProjectorBackgroundAnchor: (value: BrandBackgroundAnchor) => void;
  onUploadMedia: (file: File) => Promise<string>;
  onUploadFontError: (message: string) => void;
  emitPatch: (patch: PublicViewSetPatch) => void;
};

function BackgroundAnchorControl(props: {
  label: string;
  value: BrandBackgroundAnchor;
  onChange: (value: BrandBackgroundAnchor) => void;
}) {
  const { label, value, onChange } = props;
  return (
    <Stack spacing={0.5}>
      <Typography variant="caption" color="text.secondary">
        {label}
      </Typography>
      <ToggleButtonGroup
        exclusive
        size="small"
        fullWidth
        value={value}
        onChange={(_event, next: BrandBackgroundAnchor | null) => {
          if (!next) return;
          onChange(next);
        }}
        sx={{
          "& .MuiToggleButton-root": {
            py: 0.25,
            px: 0.75,
            fontSize: "0.72rem",
            textTransform: "none",
          },
        }}
      >
        <ToggleButton value="top">Сверху</ToggleButton>
        <ToggleButton value="center">По центру</ToggleButton>
        <ToggleButton value="bottom">Снизу</ToggleButton>
      </ToggleButtonGroup>
    </Stack>
  );
}

export function BrandImagesSection(props: Props) {
  const {
    colorGridSx,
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
    onUploadMedia,
    onUploadFontError,
    emitPatch,
  } = props;

  return (
    <Accordion>
      <AccordionSummary expandIcon={<ExpandMoreIcon />}>
        <Typography variant="subtitle2">Цвета и изображения бренда</Typography>
      </AccordionSummary>
      <AccordionDetails>
        <Stack spacing={1.5}>
          <Box sx={colorGridSx}>
            <CompactColorField
              label="Primary"
              value={brandPrimaryColor}
              onChange={setBrandPrimaryColor}
              onBlur={() => emitPatch({ brandPrimaryColor })}
            />
            <CompactColorField
              label="Accent"
              value={brandAccentColor}
              onChange={setBrandAccentColor}
              onBlur={() => emitPatch({ brandAccentColor })}
            />
            <CompactColorField
              label="Surface"
              value={brandSurfaceColor}
              onChange={setBrandSurfaceColor}
              onBlur={() => emitPatch({ brandSurfaceColor })}
            />
            <CompactColorField
              label="Text"
              value={brandTextColor}
              onChange={setBrandTextColor}
              onBlur={() => emitPatch({ brandTextColor })}
            />
            <CompactColorField
              label="Input text/border"
              value={brandInputTextColor}
              onChange={setBrandInputTextColor}
              onBlur={() => emitPatch({ brandInputTextColor })}
            />
          </Box>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: {
                xs: "repeat(2, minmax(0, 1fr))",
                md: "repeat(3, minmax(0, 1fr))",
              },
              gap: 1,
            }}
          >
            <BrandImageUploadTile
              title="Логотип"
              value={brandLogoUrl}
              uploadErrorLabel="Не удалось загрузить логотип"
              onUploadMedia={onUploadMedia}
              onUploaded={(url) => {
                setBrandLogoUrl(url);
                emitPatch({ brandLogoUrl: url });
              }}
              onClear={() => {
                setBrandLogoUrl("");
                emitPatch({ brandLogoUrl: "" });
              }}
              clearLabel="Убрать логотип"
              onError={onUploadFontError}
            />
            <BrandImageUploadTile
              title="Фон интерфейса"
              value={brandPlayerBackgroundImageUrl}
              uploadErrorLabel="Не удалось загрузить фон"
              onUploadMedia={onUploadMedia}
              onUploaded={(url) => {
                setBrandPlayerBackgroundImageUrl(url);
                emitPatch({ brandPlayerBackgroundImageUrl: url });
              }}
              onClear={() => {
                setBrandPlayerBackgroundImageUrl("");
                emitPatch({ brandPlayerBackgroundImageUrl: "" });
              }}
              clearLabel="Убрать фон"
              onError={onUploadFontError}
            />
            <BrandImageUploadTile
              title="Фон проектора"
              value={brandProjectorBackgroundImageUrl}
              uploadErrorLabel="Не удалось загрузить фон проектора"
              onUploadMedia={onUploadMedia}
              onUploaded={(url) => {
                setBrandProjectorBackgroundImageUrl(url);
                emitPatch({ brandProjectorBackgroundImageUrl: url });
              }}
              onClear={() => {
                setBrandProjectorBackgroundImageUrl("");
                emitPatch({ brandProjectorBackgroundImageUrl: "" });
              }}
              clearLabel="Убрать фон проектора"
              onError={onUploadFontError}
            />
          </Box>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
              gap: 1.25,
            }}
          >
            <BackgroundAnchorControl
              label="Положение фона интерфейса"
              value={brandPlayerBackgroundAnchor}
              onChange={(next) => {
                setBrandPlayerBackgroundAnchor(next);
                emitPatch({ brandPlayerBackgroundAnchor: next });
              }}
            />
            <BackgroundAnchorControl
              label="Положение фона проектора"
              value={brandProjectorBackgroundAnchor}
              onChange={(next) => {
                setBrandProjectorBackgroundAnchor(next);
                emitPatch({ brandProjectorBackgroundAnchor: next });
              }}
            />
          </Box>
        </Stack>
      </AccordionDetails>
    </Accordion>
  );
}
