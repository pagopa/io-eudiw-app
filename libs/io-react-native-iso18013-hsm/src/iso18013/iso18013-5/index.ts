export {
  type AcceptedFields,
  type DataToBeSigned,
  type RequestedDocument,
  type Signatures
} from '../types';

export {
  type ModuleError,
  type ModuleErrorCodes,
  ModuleErrorSchema,
  type OnErrorPayload,
  OnErrorPayloadSchema
} from './error';

export {
  addListener,
  close,
  type EngagementMode,
  ErrorCode,
  type Events,
  type EventsPayload,
  generateResponse,
  prepareResponse,
  type RetrievalMethod,
  sendErrorResponse,
  sendResponse,
  setHceModalMessage,
  startEngagement
} from './proximity';

export { parseVerifierRequest, type VerifierRequest } from './request';
