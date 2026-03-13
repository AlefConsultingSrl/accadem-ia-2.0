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
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onCancel(); }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEditing ? "Modifica logica del ramo" : "Logica del collegamento"}</DialogTitle>
          <DialogDescription>
            {isEditing
              ? "Modifica il testo o svuota il campo per eliminare il collegamento."
              : "Spiega la logica di questo collegamento. Se chiudi senza testo, il ramo verrà eliminato."}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label>Testo logica</Label>
          <textarea
            className="scala-textarea"
            value={text}
            onChange={(e) => onTextChange(e.target.value)}
            placeholder="Descrivi la logica di questo collegamento..."
            autoFocus
          />
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>
            Annulla
          </Button>
          <Button onClick={onConfirm}>
            {isEditing ? "Salva" : "Conferma"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
