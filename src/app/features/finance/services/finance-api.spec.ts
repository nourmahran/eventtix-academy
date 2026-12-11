
import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { FinanceApi } from './finance-api';

describe('FinanceApi', () => {
  let service: FinanceApi;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    });

    service = TestBed.inject(FinanceApi);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
