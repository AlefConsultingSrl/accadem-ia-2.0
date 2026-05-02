import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Download } from "lucide-react";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useTranslation } from "react-i18next";
import jsPDF from "jspdf";

interface TranscriptEntry {
  role: string;
  text: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  transcript: TranscriptEntry[] | any;
  filename: string;
}

function parseTranscript(raw: any): TranscriptEntry[] {
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (Array.isArray(parsed)) return parsed;
  } catch {}
  return [];
}

export default function TranscriptModal({ open, onOpenChange, transcript, filename }: Props) {
  const { t } = useTranslation();
  const entries = parseTranscript(transcript);

  const userLabel = t("transcript.user");
  const assistantLabel = t("transcript.assistant");

  const generateTxt = () => {
    const lines = entries.map(e => `[${e.role === "user" ? userLabel : assistantLabel}]\n${e.text}`).join("\n\n---\n\n");
    const blob = new Blob([lines], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${filename}.txt`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const generatePdf = () => {
    const doc = new jsPDF();
    const margin = 15;
    const pageWidth = doc.internal.pageSize.getWidth() - margin * 2;
    let y = 20;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.text(filename, margin, y);
    y += 12;

    for (const entry of entries) {
      const label = entry.role === "user" ? userLabel : assistantLabel;

      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);

      if (y > doc.internal.pageSize.getHeight() - 30) {
        doc.addPage();
        y = 20;
      }

      doc.text(`${label}:`, margin, y);
      y += 6;

      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      const lines = doc.splitTextToSize(entry.text || "", pageWidth);
      for (const line of lines) {
        if (y > doc.internal.pageSize.getHeight() - 15) {
          doc.addPage();
          y = 20;
        }
        doc.text(line, margin, y);
        y += 5;
      }
      y += 6;
    }

    doc.save(`${filename}.pdf`);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl h-[85vh] max-h-[85vh] flex flex-col">
        <DialogHeader className="flex-row items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            <DialogTitle className="truncate">{filename}</DialogTitle>
            <DialogDescription className="sr-only">
              {t("transcript.srDesc")}
            </DialogDescription>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className="gap-1 shrink-0">
                <Download className="h-3 w-3" /> {t("common.download")}
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onClick={generatePdf}>PDF</DropdownMenuItem>
              <DropdownMenuItem onClick={generateTxt}>TXT</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </DialogHeader>

        <ScrollArea className="flex-1 min-h-0 pr-4">
          <div className="space-y-3 py-2">
            {entries.length === 0 ? (
              <p className="text-muted-foreground text-center py-8">{t("transcript.empty")}</p>
            ) : (
              entries.map((entry, i) => (
                <div key={i} className={`flex ${entry.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div
                    className={`max-w-[80%] rounded-lg px-4 py-2 text-sm whitespace-pre-wrap ${
                      entry.role === "user"
                        ? "bg-primary text-primary-foreground rounded-br-sm"
                        : "bg-muted text-foreground rounded-bl-sm"
                    }`}
                  >
                    {entry.text}
                  </div>
                </div>
              ))
            )}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
