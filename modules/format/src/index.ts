export {
  getNestedValue,
  $path,
  type BoundDocumentPath,
  type BoundDocumentPathCreator,
} from "./common/bound-document-path.js";
export {
  $op,
  type BoundGeneralUpdateOperation,
  type BoundNonBreakingUpdateOperation,
  type UpdateOperationCreator,
} from "./updating/bound-create-update-operation.js";
export { $merge } from "./updating/bound-merge-update-operations.js";
export {
  $retarget,
  type BoundRetarget,
} from "./updating/bound-retarget-operation.js";
export {
  type AndFindOperation,
  type ComplexFindOperation,
  type FindOperation,
  type NorFindOperation,
  type OrFindOperation,
  type SimpleFindOperation,
  isAndFindOperation,
  isNorFindOperation,
  isOrFindOperation,
} from "./retrieving/find-operation.js";
export {
  type ArrayOperatorName,
  type BSONTypeNumber,
  type BSONTypeString,
  type BitwiseQueryOperator,
  type ComparisonQueryOperator,
  type ElementQueryOperator,
  type EqCondition,
  type EvaluationQueryOperator,
  type GeospatialQueryOperator,
  type LogicalQueryOperator,
  type QueryCondition,
  type QueryOperator,
  getBSONTypeNumber,
  getBSONTypeString,
  isQueryCondition,
} from "./retrieving/query-condition.js";
export {
  type DocumentPath,
  type DotNotationString,
  convertToDotNotationString,
  createDocumentPath,
  hasOwnNestedProperty,
  parseDocumentPath,
} from "./common/document-path.js";
export { $bind } from "./updating/bind.js";
export {
  type BreakingOperator,
  type GeneralRegularUpdateOperation,
  type GeneralUpdateOperation,
  type NonBreakingUpdateOperationOrSetOperand,
  type NonBreakingUpdateOperation,
  type RegularUpdateOperand,
  type RegularUpdateOperation,
  type RenameOperand,
  Restorable,
  type RestoreOperand,
  type UpdateOperand,
  type UpdateOperation,
  type UpdateOperationOrSetOperand,
  type UpdateOperator,
  allUpdateOperators,
} from "./updating/update-operation.js";
export {
  type SortNotation,
  sortByNotation,
} from "./common/sort-by-notation.js";
export {
  type UpdateOperandReducer,
  type UpdateOperationReducer,
  reduceUpdateOperand,
  reduceUpdateOperation,
} from "./updating/reduce-update-operation.js";
export {
  findOperationToJSON,
  queryConditionToJSON,
} from "./retrieving/find-operation-to-json.js";
export {
  normalizeUpdateOperation,
  toUpdateOperation,
} from "./updating/normalize-update-operation.js";
export {
  retargetAndRestore,
  retargetOperation,
} from "./updating/retarget-operation.js";

export { createUpdateOperation } from "./updating/create-update-operation.js";
export { mergeUpdateOperations } from "./updating/merge-update-operations.js";
export { normalizeQueryCondition } from "./retrieving/normalize-query-condition.js";
export { visitFindOperation } from "./retrieving/visit-find-operation.js";
export { visitUpdateOperation } from "./updating/visit-update-operation.js";
export { toMongoFindOperation } from "./retrieving/to-mongo-find-operation.js";
export { toMongoUpdateOperation } from "./updating/to-mongo-update-operation.js";
export {
  validateUpdateOperation,
  type UpdateOperationValidationResult,
} from "./updating/validate-update-operation.js";
