import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { NotFoundPage } from './NotFoundPage';

jest.mock('lottie-react', () => {
    return function MockLottie() {
        return <div data-testid="lottie-animation" />;
    };
});

jest.mock('../assets', () => ({
    notFoundPageAnimation: {}
}));

describe('NotFoundPage Unit Tests', () => {
    test('should display the 404 heading', () => {
        render(
            <MemoryRouter>
                <NotFoundPage />
            </MemoryRouter>
        );

        expect(
            screen.getByRole('heading', { name: '404 Not Found' })
        ).toBeInTheDocument();
    });

    test('should display the error message', () => {
        render(
            <MemoryRouter>
                <NotFoundPage />
            </MemoryRouter>
        );

        expect(
            screen.getByText(
                "Sorry, we coudn't find the page you were looking for"
            )
        ).toBeInTheDocument();
    });

    test('should display the homepage navigation link', () => {
        render(
            <MemoryRouter>
                <NotFoundPage />
            </MemoryRouter>
        );

        const homeLink = screen.getByRole('link', {
            name: 'Go back to homePage'
        });

        expect(homeLink).toBeInTheDocument();
        expect(homeLink).toHaveAttribute('href', '/');
    });
});
