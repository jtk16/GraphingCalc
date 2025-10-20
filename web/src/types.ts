export type Unit = string;
export type Scalar = number;
export type SymbolName = string;

export type Expr = {
  op: string;
  args?: Expr[];
  sym?: SymbolName;
  val?: Scalar;
  unit?: Unit;
};

export type DerivationStep = {
  rule: string;
  explanation?: string;
  input: Expr;
  output: Expr;
};

export type PlotKind =
  | 'cartesian2d'
  | 'param2d'
  | 'implicit2d'
  | 'bode'
  | 'nyquist'
  | 'root_locus'
  | 'vector2d'
  | 'contour'
  | 'cartesian3d';

export type PlotSpec = {
  kind: PlotKind;
  expr?: Expr;
  range?: { var: string; min: number; max: number; steps?: number };
  annotations?: string[];
};

export type TaskResult = {
  latex?: string;
  steps: DerivationStep[];
  plots: PlotSpec[];
  values: Record<string, unknown>;
};

