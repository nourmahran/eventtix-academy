import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { Checkout } from './checkout';
import { AuthService } from '../../../../core/auth/auth.service';
import { BookingStorage } from '../../services/booking-storage';
import { CheckoutDraftService } from '../../../../shared/services/checkout-draft.service';
import { SoundService } from '../../../../core/preferences/sound.service';

describe('Checkout seat hold', () => {
  const hold = { eventId: 1, seats: ['A1', 'A2'], studentDiscount: false, expiresAt: '2099-01-01T00:00:00Z' };
  let drafts: jasmine.SpyObj<CheckoutDraftService>;
  let storage: jasmine.SpyObj<BookingStorage>;

  beforeEach(() => {
    drafts = jasmine.createSpyObj<CheckoutDraftService>('drafts', ['get', 'clear']);
    drafts.get.and.resolveTo(hold);
    drafts.clear.and.resolveTo();
    storage = jasmine.createSpyObj<BookingStorage>('storage', ['pending', 'confirm']);
    storage.pending.and.returnValue({ eventId: 1, selectedSeats: ['A2', 'A1'], isStudent: false,
      totalPrice: 0, discountAmount: 0, finalTotal: 0 });
    storage.confirm.and.callFake(async ticket => ticket);
    TestBed.configureTestingModule({
      imports: [Checkout],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ id: '1' }) } } },
        { provide: AuthService, useValue: { serverMode: true, hasRole: () => false, user: () => null } },
        { provide: BookingStorage, useValue: storage },
        { provide: CheckoutDraftService, useValue: drafts },
        { provide: SoundService, useValue: { success: async () => {}, error: async () => {} } },
      ],
    });
    TestBed.overrideComponent(Checkout, { set: { template: '', imports: [] } });
  });

  async function open(): Promise<Checkout> {
    const fixture = TestBed.createComponent(Checkout);
    await fixture.whenStable();
    await new Promise(resolve => setTimeout(resolve));
    return fixture.componentInstance;
  }

  it('confirms while the hold matches, whatever the seat order', async () => {
    const page = await open();
    await page.confirmBooking();
    expect(storage.confirm).toHaveBeenCalled();
  });

  it('does not confirm when the hold cannot be checked', async () => {
    drafts.get.and.callFake(() => Promise.reject(new Error('offline')));
    const page = await open();
    await page.confirmBooking();
    expect(storage.confirm).not.toHaveBeenCalled();
    expect(page.error).toBeTruthy();
  });

  it('does not confirm when the hold expires after the page opened', async () => {
    const page = await open();
    drafts.get.and.resolveTo(null);
    await page.confirmBooking();
    expect(storage.confirm).not.toHaveBeenCalled();
    expect(page.holdExpired).toBeTrue();
  });

  it('does not confirm seats that differ from the held seats', async () => {
    drafts.get.and.resolveTo({ ...hold, seats: ['B1'] });
    const page = await open();
    await page.confirmBooking();
    expect(storage.confirm).not.toHaveBeenCalled();
  });

  it('allows a retry once the server is reachable again', async () => {
    const page = await open();
    drafts.get.and.callFake(() => Promise.reject(new Error('offline')));
    await page.confirmBooking();
    drafts.get.and.resolveTo(hold);
    await page.confirmBooking();
    expect(storage.confirm).toHaveBeenCalledTimes(1);
  });
});
