import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

interface ChoiceProps<T extends string | number> {
  label: string;
  value: T;
  options: readonly T[];
  name: (option: T) => string;
  onChange: (option: T) => void;
}

/** A list of options in a toolbar. Its label is for screen readers only. */
export function Choice<T extends string | number>({
  label,
  value,
  options,
  name,
  onChange,
}: ChoiceProps<T>) {
  return (
    <Select
      value={String(value)}
      onValueChange={(next) => {
        const option = options.find((candidate) => String(candidate) === next);
        if (option !== undefined) onChange(option);
      }}
    >
      <SelectTrigger aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {options.map((option) => (
          <SelectItem key={option} value={String(option)}>
            {name(option)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
