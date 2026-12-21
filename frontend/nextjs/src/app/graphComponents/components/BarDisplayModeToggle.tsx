import SegmentedControl, { type SegmentedOption } from "@/components/SegmentedControl";
import { BarDisplayMode } from "../data/buildSmurfBarGraphData";

type BarDisplayModeToggleProps = {
  mode: BarDisplayMode;
  onChange: (mode: BarDisplayMode) => void;
};

const OPTIONS: ReadonlyArray<SegmentedOption<BarDisplayMode>> = [
  { value: BarDisplayMode.BY_DAY, label: "By day" },
  { value: BarDisplayMode.BY_TRANSACTION, label: "By transaction" },
];

export default function BarDisplayModeToggle({ mode, onChange }: BarDisplayModeToggleProps) {
  return (
    <div className="mb-4 flex items-center gap-3">
      <span className="text-sm font-medium text-fg">Display mode</span>
      <SegmentedControl options={OPTIONS} value={mode} onChange={onChange} ariaLabel="Display mode" />
    </div>
  );
}
