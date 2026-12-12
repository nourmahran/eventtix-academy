import { TestBed } from '@angular/core/testing';
import { DepartmentBudget } from './department-budget/department-budget';
import { EventFinance } from './event-finance/event-finance';
import { FinanceApi } from './services/finance-api';
import { AuthService } from '../../core/auth/auth.service';
import { SoundService } from '../../core/preferences/sound.service';

describe('Finance pages with the server API', () => {
  let api: jasmine.SpyObj<FinanceApi>;
  beforeEach(() => {
    localStorage.clear();
    api = jasmine.createSpyObj<FinanceApi>('FinanceApi', ['getDepartments', 'createDepartment', 'addDepartmentTransaction', 'getEventFinance', 'addEventEntry']);
    api.getDepartments.and.resolveTo([{ id: 4, name: 'Teaching', transactions: [{ id: 1, type: 'income', description: 'Grant', amount: 900 }] }]);
    api.getEventFinance.and.resolveTo([{ id: 9, name: 'Gala', ticketRevenue: 630, sponsorship: 100, otherIncome: 0, expenses: [{ description: 'Venue', amount: 200 }] }]);
    TestBed.configureTestingModule({ providers: [
      { provide: FinanceApi, useValue: api },
      { provide: SoundService, useValue: { success: () => Promise.resolve(), error: () => Promise.resolve() } },
      { provide: AuthService, useValue: { serverMode: true } }
    ] });
  });
  afterEach(() => localStorage.clear());

  it('department budgets load from and save to the server, not the browser', async () => {
    const page = TestBed.runInInjectionContext(() => new DepartmentBudget());
    await new Promise(r => setTimeout(r));
    expect(page.departments[0].name).toBe('Teaching');
    api.createDepartment.and.resolveTo({ id: 5, name: 'Arts', transactions: [] });
    page.name = 'Arts';
    await page.addDepartment();
    expect(api.createDepartment).toHaveBeenCalledWith('Arts');
    page.selectedId = '4'; page.description = 'Posters'; page.amount = 50; page.type = 'expense';
    api.addDepartmentTransaction.and.resolveTo({ id: 4, name: 'Teaching', transactions: [] });
    await page.addTransaction();
    expect(api.addDepartmentTransaction).toHaveBeenCalledWith(4, { type: 'expense', description: 'Posters', amount: 50 });
    expect(localStorage.getItem('eventtix.departments.v1')).toBeNull();
  });

  it('event finance shows server revenue and saves entries to the server', async () => {
    spyOn(window, 'alert');
    const page = TestBed.runInInjectionContext(() => new EventFinance());
    await new Promise(r => setTimeout(r));
    expect(page.events.length).toBe(1);
    expect(page.getIncome(page.events[0])).toBe(730);
    expect(page.getProfit(page.events[0])).toBe(530);
    api.addEventEntry.and.resolveTo([{ id: 9, name: 'Gala', ticketRevenue: 630, sponsorship: 100, otherIncome: 0, expenses: [{ description: 'Venue', amount: 200 }, { description: 'DJ', amount: 300 }] }]);
    page.transactionType = 'expense'; page.transactionDescription = 'DJ'; page.transactionAmount = 300;
    await page.addTransaction();
    expect(api.addEventEntry).toHaveBeenCalledWith(9, { type: 'expense', description: 'DJ', amount: 300 });
    expect(page.getExpenses(page.events[0])).toBe(500);
    expect(localStorage.getItem('eventtix.event-finance.v1')).toBeNull();
  });
});
