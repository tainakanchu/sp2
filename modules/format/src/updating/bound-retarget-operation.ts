import {
  BoundDocumentPath,
  NestedValue,
} from "../common/bound-document-path.js";
import {
  BoundGeneralUpdateOperation,
  BoundNonBreakingUpdateOperation,
} from "./bound-create-update-operation.js";

import { retargetOperation } from "./retarget-operation.js";

export function $retarget<T>(): BoundRetarget<T> {
  // @ts-expect-error surpress for typing.
  return retargetOperation;
}

export interface BoundRetarget<T> {
  <
    U extends NestedValue<T, K1, K2, K3, K4, K5, K6, K7, K8>,
    K1,
    K2,
    K3,
    K4,
    K5,
    K6,
    K7,
    K8,
  >(
    docPath: BoundDocumentPath<T, K1, K2, K3, K4, K5, K6, K7, K8>,
    operation: BoundNonBreakingUpdateOperation<U>
  ): BoundNonBreakingUpdateOperation<T>;

  <
    U extends NestedValue<T, K1, K2, K3, K4, K5, K6, K7, K8>,
    K1,
    K2,
    K3,
    K4,
    K5,
    K6,
    K7,
    K8,
  >(
    docPath: BoundDocumentPath<T, K1, K2, K3, K4, K5, K6, K7, K8>,
    operation: BoundGeneralUpdateOperation<U>
  ): BoundGeneralUpdateOperation<T>;
}
