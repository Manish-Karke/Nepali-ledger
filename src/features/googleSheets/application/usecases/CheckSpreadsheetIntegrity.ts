import type {
  SpreadsheetIntegrityResult,
} from '../services/SpreadsheetIntegrityService';

import type {
  SpreadsheetIntegrityService,
} from '../services/SpreadsheetIntegrityService';

export class CheckSpreadsheetIntegrity {
  constructor(
    private readonly integrityService: SpreadsheetIntegrityService,
  ) {}

  async execute(): Promise<SpreadsheetIntegrityResult> {
    return this.integrityService.check();
  }
}

export function createCheckSpreadsheetIntegrity(
  integrityService: SpreadsheetIntegrityService,
): CheckSpreadsheetIntegrity {
  return new CheckSpreadsheetIntegrity(integrityService);
}