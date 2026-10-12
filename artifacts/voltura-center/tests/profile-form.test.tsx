import { act, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  breakTracker, brokenTrackers, completeProfile, expectEvents, fillProfile,
  incompleteProfile, mocks, profileSuccess, submitProfile,
} from './purchase-harness';
import { ProfileForm } from '@/components/profile-form';

describe('profile completion analytics', () => {
  it('waits for a successful incomplete-to-complete server response', () => {
    const onSaved = vi.fn();
    const view = render(<ProfileForm profile={incompleteProfile} onSaved={onSaved} />);
    fillProfile();
    submitProfile();
    expect(mocks.save).toHaveBeenCalledTimes(1);
    expectEvents();
    expect(onSaved).not.toHaveBeenCalled();
    expect(screen.queryByTestId('text-profile-saved')).toBeNull();
    profileSuccess();
    expectEvents('customer_profile_completed');
    expect(mocks.setQueryData).toHaveBeenCalledWith(['customerProfile'], completeProfile);
    expect(mocks.setSavedPhone).toHaveBeenCalledWith(completeProfile.phone);
    expect(onSaved).toHaveBeenCalledWith(completeProfile);
    expect(screen.getByTestId('text-profile-saved').textContent).toBe('Profile saved');
    view.rerender(<ProfileForm profile={completeProfile} onSaved={onSaved} />);
    submitProfile();
    profileSuccess(completeProfile, 1);
    expect(mocks.save).toHaveBeenCalledTimes(2);
    expectEvents('customer_profile_completed');
  });

  it.each([false, true])('does not count successful edits when initial completion is %s and no transition occurs', (complete) => {
    const profile = { ...completeProfile, complete };
    render(<ProfileForm profile={profile} />);
    submitProfile();
    profileSuccess(profile);
    expectEvents();
    expect(screen.getByTestId('text-profile-saved')).toBeTruthy();
  });

  it('local validation never submits or emits an event', () => {
    render(<ProfileForm profile={incompleteProfile} />);
    submitProfile();
    expect(screen.getByRole('alert').textContent).toContain('valid phone');
    expect(mocks.save).not.toHaveBeenCalled();
    expectEvents();
  });

  it.each([
    { data: { error: 'Server refused private customer details' } },
    new TypeError('Network rejected private@example.invalid'),
  ])('failed saves and retries count only the eventual completion', (error) => {
    const onSaved = vi.fn();
    render(<ProfileForm profile={incompleteProfile} onSaved={onSaved} />);
    fillProfile();
    submitProfile();
    act(() => mocks.save.mock.calls[0][1].onError(error));
    expect(screen.getByRole('alert')).toBeTruthy();
    expectEvents();
    expect(mocks.setQueryData).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
    submitProfile();
    expectEvents();
    profileSuccess(completeProfile, 1);
    expect(mocks.save).toHaveBeenCalledTimes(2);
    expectEvents('customer_profile_completed');
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  it.each(brokenTrackers)('still saves and calls the caller when tracker is %s', async (mode) => {
    breakTracker(mode);
    const onSaved = vi.fn();
    render(<ProfileForm profile={incompleteProfile} onSaved={onSaved} />);
    fillProfile();
    submitProfile();
    profileSuccess();
    await act(async () => { await Promise.resolve(); });
    expect(onSaved).toHaveBeenCalledWith(completeProfile);
    expect(mocks.setQueryData).toHaveBeenCalledWith(['customerProfile'], completeProfile);
    expect(mocks.setSavedPhone).toHaveBeenCalledWith(completeProfile.phone);
    expect(screen.getByTestId('text-profile-saved')).toBeTruthy();
    expectEvents(...(mode === 'absent' ? [] : ['customer_profile_completed']));
  });
});
