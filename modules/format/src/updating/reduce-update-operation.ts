import {
  GeneralUpdateOperation,
  RegularUpdateOperand,
  RegularUpdateValue,
  UpdateOperator,
} from "./update-operation.js";

import { DocumentPath } from "../common/document-path.js";
import { normalizeUpdateOperation } from "./normalize-update-operation.js";

export type UpdateOperandReducer<T, OP extends UpdateOperator> = (
  acc: T,
  docPath: string,
  value: RegularUpdateValue<OP>,
  index: number
) => T;

export type UpdateOperationReducer<T, OP extends UpdateOperator> = (
  acc: T,
  operator: OP,
  operand: RegularUpdateOperand<OP>,
  index: number
) => T;

export function reduceUpdateOperand<T, OP extends UpdateOperator>(
  operand: RegularUpdateOperand<OP>,
  fn: UpdateOperandReducer<T, OP>,
  initialValue: T
): T {
  return Object.entries(operand).reduce((acc, val, i) => {
    const docPath: DocumentPath = val[0];
    const value: RegularUpdateValue<OP> = val[1];
    return fn(acc, docPath, value, i);
  }, initialValue);
}

export function reduceUpdateOperation<T, OP extends UpdateOperator>(
  operation: GeneralUpdateOperation,
  fn: UpdateOperationReducer<T, OP>,
  initialValue: T
): T {
  const uOp = normalizeUpdateOperation(operation);
  return Object.entries(uOp).reduce((acc, val, i) => {
    // @ts-expect-error operator is UpdateOperator
    const operator: UpdateOperator = val[0];
    const operand: RegularUpdateOperand<typeof operator> = val[1];
    // @ts-expect-error compatible
    return fn(acc, operator, operand, i);
  }, initialValue);
}
