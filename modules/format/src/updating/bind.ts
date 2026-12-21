import { BoundDocumentPathCreator } from "../common/bound-document-path.js";
import { BoundMergeOperations } from "./bound-merge-update-operations.js";
import { BoundRetarget } from "./bound-retarget-operation.js";
import { UpdateOperationCreator } from "./bound-create-update-operation.js";
import { UpdateOperator } from "./update-operation.js";
import { createDocumentPath } from "../common/document-path.js";
import { mergeUpdateOperations } from "./merge-update-operations.js";
import { retargetOperation } from "./retarget-operation.js";
import { updateOpearationCreator } from "./bound-create-update-operation.js";

const updateOperationCreatorAndDocumentPathCreatorAndRetargetFunctionAndMergeFunction =
  Object.assign({}, updateOpearationCreator, {
    $docPath: createDocumentPath,
    $merge: mergeUpdateOperations,
    $path: createDocumentPath,
    $retarget: retargetOperation,
  });

export function $bind<T>(): {
  [OP in UpdateOperator]: UpdateOperationCreator<OP, T>;
} & {
  $docPath: BoundDocumentPathCreator<T>;
  $merge: BoundMergeOperations<T>;
  $path: BoundDocumentPathCreator<T>;
  $retarget: BoundRetarget<T>;
} {
  // @ts-expect-error surpress for typing.
  return updateOperationCreatorAndDocumentPathCreatorAndRetargetFunctionAndMergeFunction;
}
