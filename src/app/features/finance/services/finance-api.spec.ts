import { TestBed } from '@angular/core/testing';

import { FinanceApi } from './finance-api';

describe('FinanceApi', () => {
  let service: FinanceApi;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(FinanceApi);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
