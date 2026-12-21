import {
  UpdateOperand,
  UpdateOperation,
  UpdateOperator,
  UpdateValue,
} from "./update-operation";

import { DocumentPath } from "../common/document-path";
import { objectWith } from "../common/es5-semantics";

type KeyValuePair<OP extends UpdateOperator> = [DocumentPath, UpdateValue<OP>];

export function createUpdateOperation<OP extends UpdateOperator>(
  operator: OP,
  ...params: KeyValuePair<OP>[]
): UpdateOperation<OP>;

// eslint-disable-next-line no-redeclare
export function createUpdateOperation<OP extends UpdateOperator>(
  operator: OP,
  key: DocumentPath,
  value: UpdateValue<OP>
): UpdateOperation<OP>;

// eslint-disable-next-line no-redeclare
export function createUpdateOperation<OP extends UpdateOperator>(
  operator: OP,
  ...params: KeyValuePair<OP>[] | KeyValuePair<OP>
): UpdateOperation<OP> {
  if (isKeyValuePair(params)) {
    const docPath = params[0];
    const value = params[1];
    // @ts-ignore compatible with UpdateOperation<OP>
    return objectWith(operator, objectWith(docPath, value));
  }
  // @ts-ignore compatible with UpdateOperation<OP>
  return objectWith(
    operator,
    params.reduce((acc, pair) => {
      const docPath = pair[0];
      const value = pair[1];
      acc[docPath] = value;
      return acc;
    }, <UpdateOperand<OP>>{})
  );
}

function isKeyValuePair<OP extends UpdateOperator>(
  val: KeyValuePair<OP>[] | KeyValuePair<OP>
): val is KeyValuePair<OP> {
  return val.length === 2 && typeof val[0] === "string";
}
