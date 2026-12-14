export type StepFrequency =
  | { kind: "daily" }
  | { kind: "everyNDays"; n: number }
  | { kind: "weekdays"; days: number[] }
  | { kind: "asNeeded"; estimatedUsesPerDay?: number };

export interface RefillCalculationInput {
  productName: string;
  quantityPerUse: number;
  quantityUnit: string;
  frequency: StepFrequency;
  periodsPerDay: 1 | 2;
  productSizeAmount?: number;
  productSizeUnit?: string;
  startDateIso: string;
  leadDays: number;
}

export type RefillCalculationResult =
  | {
      status: "calculated";
      usesPerDay: number;
      unitsPerDay: number;
      supplyDays: number;
      estimatedDepletionIso: string;
      reminderDateIso: string;
      calculationBasis: string;
    }
  | {
      status: "not_calculated";
      reason: string;
    };

export function getUsesPerDay(frequency: StepFrequency): number | null {
  switch (frequency.kind) {
    case "daily":
      return 1;
    case "everyNDays":
      return frequency.n > 0 ? 1 / frequency.n : null;
    case "weekdays":
      return frequency.days.length > 0 ? frequency.days.length / 7 : null;
    case "asNeeded":
      return frequency.estimatedUsesPerDay && frequency.estimatedUsesPerDay > 0
        ? frequency.estimatedUsesPerDay
        : null;
  }
}

function addDaysIso(isoDate: string, days: number): string {
  const base = new Date(`${isoDate.slice(0, 10)}T00:00:00.000Z`);
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
}

export function calculateProductRefill(
  input: RefillCalculationInput
): RefillCalculationResult {
  if (!input.productSizeAmount || input.productSizeAmount <= 0) {
    return {
      status: "not_calculated",
      reason: "Not calculated — product size missing",
    };
  }
  if (!input.quantityPerUse || input.quantityPerUse <= 0) {
    return {
      status: "not_calculated",
      reason: "Not calculated — quantity per use missing",
    };
  }

  const usesPerDay = getUsesPerDay(input.frequency);
  if (!usesPerDay || usesPerDay <= 0) {
    return {
      status: "not_calculated",
      reason: "Not calculated — frequency estimate missing",
    };
  }

  const unitsPerDay = Number(
    (input.quantityPerUse * usesPerDay * input.periodsPerDay).toFixed(4)
  );
  const supplyDays = Math.floor(input.productSizeAmount / unitsPerDay);

  if (!Number.isFinite(supplyDays) || supplyDays <= 0) {
    return {
      status: "not_calculated",
      reason: "Not calculated — invalid supply ratio",
    };
  }

  const estimatedDepletionIso = addDaysIso(input.startDateIso, supplyDays);
  const reminderOffset = Math.max(0, supplyDays - Math.max(0, input.leadDays));
  const reminderDateIso = addDaysIso(input.startDateIso, reminderOffset);

  const unitLabel = input.productSizeUnit ?? input.quantityUnit;
  const calculationBasis = `${input.productSizeAmount} ${unitLabel} ÷ ${Number(
    unitsPerDay.toFixed(2)
  )} ${input.quantityUnit}/day = ${supplyDays} days`;

  return {
    status: "calculated",
    usesPerDay,
    unitsPerDay,
    supplyDays,
    estimatedDepletionIso,
    reminderDateIso,
    calculationBasis,
  };
}
