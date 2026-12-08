import { useMemo } from "react";
import { MenuItem, TextField } from "@mui/material";
import type { PublicViewSetPatch } from "../../../publicViewContract";
import {
  buildProjectorQuestionFontPatchForSelection,
  familyOptionLabel,
  listFontFamilyOptions,
  type AdminFontEntry,
} from "../../../features/admin/fontPickerUtils";

const INHERIT_VALUE = "";

type Props = {
  projectorQuestionFontFamily: string;
  setProjectorQuestionFontFamily: (value: string) => void;
  setProjectorQuestionFontUrl: (value: string) => void;
  setProjectorQuestionFontUrls: (value: string[]) => void;
  availableFonts: AdminFontEntry[];
  emitPatch: (patch: PublicViewSetPatch) => void;
};

export function ProjectorQuestionFontPicker({
  projectorQuestionFontFamily,
  setProjectorQuestionFontFamily,
  setProjectorQuestionFontUrl,
  setProjectorQuestionFontUrls,
  availableFonts,
  emitPatch,
}: Props) {
  const options = useMemo(() => listFontFamilyOptions(availableFonts), [availableFonts]);
  const value = projectorQuestionFontFamily.trim() || INHERIT_VALUE;

  return (
    <TextField
      select
      size="small"
      label="Шрифт вопроса на проекторе"
      value={value}
      onChange={(e) => {
        const next = e.target.value;
        const patch = buildProjectorQuestionFontPatchForSelection(next, availableFonts);
        setProjectorQuestionFontFamily(patch.projectorQuestionFontFamily ?? "");
        setProjectorQuestionFontUrl(patch.projectorQuestionFontUrl ?? "");
        setProjectorQuestionFontUrls(patch.projectorQuestionFontUrls ?? []);
        emitPatch(patch);
      }}
      helperText="Пустое значение — тот же шрифт, что у ивента"
      sx={{ minWidth: 280 }}
    >
      <MenuItem value={INHERIT_VALUE}>Как у ивента</MenuItem>
      {options.map((option) => (
        <MenuItem key={option.cssFamily} value={option.cssFamily}>
          {familyOptionLabel(option)}
        </MenuItem>
      ))}
    </TextField>
  );
}
