import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useTranslation } from "react-i18next";

interface LogicTextModalProps {
  open: boolean;
  text: string;
  onTextChange: (text: string) => void;
  onConfirm: () => void;
  onCancel: () => void;
  isEditing: boolean;
}

export default function LogicTextModal({
  open,
  text,
  onTextChange,
  onConfirm,
  onCancel,
  isEditing,
}: LogicTextModalProps) {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onCancel(); }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEditing ? t("logic.modalEdit") : t("logic.modalNew")}</DialogTitle>
          <DialogDescription>
            {isEditing ? t("logic.modalEditDesc") : t("logic.modalNewDesc")}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label>{t("logic.logicText")}</Label>
          <textarea
            className="scala-textarea"
            value={text}
            onChange={(e) => onTextChange(e.target.value)}
            placeholder={t("logic.logicTextPlaceholder")}
            autoFocus
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>
            {t("common.cancel")}
          </Button>
          <Button onClick={onConfirm}>
            {isEditing ? t("common.save") : t("common.confirm")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
