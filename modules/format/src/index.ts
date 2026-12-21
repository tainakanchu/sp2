export {
  getNestedValue,
  $path,
  type BoundDocumentPath,
  type BoundDocumentPathCreator,
} from "./common/bound-document-path";
export {
  $op,
  type BoundGeneralUpdateOperation,
  type BoundNonBreakingUpdateOperation,
  type UpdateOperationCreator,
} from "./updating/bound-create-update-operation";
export { $merge } from "./updating/bound-merge-update-operations";
export {
  $retarget,
  type BoundRetarget,
} from "./updating/bound-retarget-operation";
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
} from "./retrieving/find-operation";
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
} from "./retrieving/query-condition";
export {
  type DocumentPath,
  type DotNotationString,
  convertToDotNotationString,
  createDocumentPath,
  hasOwnNestedProperty,
  parseDocumentPath,
} from "./common/document-path";
export { $bind } from "./updating/bind";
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
} from "./updating/update-operation";
export { type SortNotation, sortByNotation } from "./common/sort-by-notation";
export {
  type UpdateOperandReducer,
  type UpdateOperationReducer,
  reduceUpdateOperand,
  reduceUpdateOperation,
} from "./updating/reduce-update-operation";
export {
  findOperationToJSON,
  queryConditionToJSON,
} from "./retrieving/find-operation-to-json";
export {
  normalizeUpdateOperation,
  toUpdateOperation,
} from "./updating/normalize-update-operation";
export {
  retargetAndRestore,
  retargetOperation,
} from "./updating/retarget-operation";

export { createUpdateOperation } from "./updating/create-update-operation";
export { mergeUpdateOperations } from "./updating/merge-update-operations";
export { normalizeQueryCondition } from "./retrieving/normalize-query-condition";
export { visitFindOperation } from "./retrieving/visit-find-operation";
export { visitUpdateOperation } from "./updating/visit-update-operation";
export { toMongoFindOperation } from "./retrieving/to-mongo-find-operation";
export { toMongoUpdateOperation } from "./updating/to-mongo-update-operation";
export {
  validateUpdateOperation,
  type UpdateOperationValidationResult,
} from "./updating/validate-update-operation";
