import 'zone.js';
import 'zone.js/testing';
import { TestBed } from '@angular/core/testing';
import {
    BrowserDynamicTestingModule,
    platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { firstValueFrom } from 'rxjs';
import { AdminApiService } from './admin-api.service';
import { SupabaseService } from './supabase.service';
import {
    GetAdminRecipesResponseDto,
    GetAdminRecipeIngredientsResponseDto,
    GetAdminRecipeDetailVisitsResponseDto,
    AdminRecipeIngredientsNormalizationResponseDto,
    GetAdminUsersResponseDto,
    UpdateAdminUserRoleResponseDto,
    GetAdminCookbooksResponseDto,
    CreateAdminCookbookResponseDto,
    UpdateAdminCookbookFlagResponseDto,
    SetAdminCookbookCoverResponseDto,
    UpdateAdminCookbookColorResponseDto,
    GetAdminCookbookRecipeTargetsResponseDto,
    AddAdminRecipeToCookbooksResponseDto,
    GenerateAdminCookbookAiCoverResponseDto,
    SetAdminCookbookAiCoverResponseDto,
    GenerateAdminCookbookTextResponseDto,
    UpdateAdminCookbookTextsResponseDto,
    AdminRecipeImageOriginResponseDto,
} from '../../../../shared/contracts/types';

interface MockSupabaseService {
    functions: {
        invoke: ReturnType<typeof vi.fn>;
    };
}

describe('AdminApiService', () => {
    let service: AdminApiService;
    let mockSupabaseService: MockSupabaseService;

    beforeAll(() => {
        TestBed.resetTestEnvironment();
        TestBed.initTestEnvironment(
            BrowserDynamicTestingModule,
            platformBrowserDynamicTesting()
        );
    });

    beforeEach(async () => {
        mockSupabaseService = {
            functions: {
                invoke: vi.fn(),
            },
        };

        await TestBed.configureTestingModule({
            providers: [
                AdminApiService,
                { provide: SupabaseService, useValue: mockSupabaseService },
            ],
        }).compileComponents();

        service = TestBed.inject(AdminApiService);
        vi.clearAllMocks();
    });

    describe('getUsers()', () => {
        it('powinien budować poprawny endpoint z query string', async () => {
            const mockResponse: GetAdminUsersResponseDto = {
                data: [],
                pagination: {
                    currentPage: 1,
                    pageSize: 25,
                    totalPages: 0,
                    totalItems: 0,
                },
                sorting: {
                    sort_by: 'created_at',
                    sort_dir: 'desc',
                },
            };

            mockSupabaseService.functions.invoke.mockResolvedValue({
                data: mockResponse,
                error: null,
            });

            const result = await firstValueFrom(
                service.getUsers({
                    page: 1,
                    page_size: 25,
                    sort_by: 'created_at',
                    sort_dir: 'desc',
                })
            );

            expect(result).toEqual(mockResponse);
            expect(mockSupabaseService.functions.invoke).toHaveBeenCalledWith(
                'admin/users?page=1&page_size=25&sort_by=created_at&sort_dir=desc',
                { method: 'GET' }
            );
        });

        it('powinien mapować błąd i status HTTP', async () => {
            mockSupabaseService.functions.invoke.mockResolvedValue({
                data: null,
                error: { message: 'Unauthorized', status: 401 },
            });

            await expect(
                firstValueFrom(
                    service.getUsers({
                        page: 1,
                        page_size: 25,
                    })
                )
            ).rejects.toMatchObject({
                message: 'Unauthorized',
                status: 401,
            });
        });

        it('powinien rzucić błąd gdy odpowiedź nie zawiera data', async () => {
            mockSupabaseService.functions.invoke.mockResolvedValue({
                data: null,
                error: null,
            });

            await expect(
                firstValueFrom(
                    service.getUsers({
                        page: 1,
                        page_size: 25,
                    })
                )
            ).rejects.toThrow('Nie udało się pobrać listy użytkowników');
        });
    });

    describe('cookbooks()', () => {
        const cookbookResponse: GetAdminCookbooksResponseDto = { data: [] };
        const createdResponse: CreateAdminCookbookResponseDto = {
            data: {
                id: 1,
                title: 'Zupy',
                description: '',
                is_published: false,
                is_promoted: false,
                created_at: '2026-12-06T12:00:00.000Z',
            },
        };

        it('wywołuje listę i tworzenie przez funkcję admin', async () => {
            mockSupabaseService.functions.invoke
                .mockResolvedValueOnce({ data: cookbookResponse, error: null })
                .mockResolvedValueOnce({ data: createdResponse, error: null });

            await expect(firstValueFrom(service.getCookbooks())).resolves.toEqual(cookbookResponse);
            await expect(
                firstValueFrom(
                    service.createCookbook({
                        title: ' Zupy ',
                        description: '',
                        is_published: false,
                        is_promoted: true,
                    })
                )
            ).resolves.toEqual(createdResponse);
            expect(mockSupabaseService.functions.invoke).toHaveBeenNthCalledWith(
                1,
                'admin/cookbooks',
                { method: 'GET' }
            );
            expect(mockSupabaseService.functions.invoke).toHaveBeenNthCalledWith(
                2,
                'admin/cookbooks',
                {
                    method: 'POST',
                    body: {
                        title: ' Zupy ',
                        description: '',
                        is_published: false,
                        is_promoted: true,
                    },
                }
            );
        });

        it('przekazuje błąd konfliktu oraz błąd pustej odpowiedzi', async () => {
            mockSupabaseService.functions.invoke.mockResolvedValue({
                data: null,
                error: { message: 'Conflict', status: 409 },
            });
            await expect(firstValueFrom(service.createCookbook({ title: 'Zupy' }))).rejects.toMatchObject({
                status: 409,
            });

            mockSupabaseService.functions.invoke.mockResolvedValue({ data: null, error: null });
            await expect(firstValueFrom(service.getCookbooks())).rejects.toThrow(
                'Nie udało się pobrać książek kucharskich'
            );
        });

        it('wysyła PATCH flagi przez funkcję admin', async () => {
            const response: UpdateAdminCookbookFlagResponseDto = {
                data: { id: 1, flag: 'is_promoted', value: true },
            };
            mockSupabaseService.functions.invoke.mockResolvedValue({ data: response, error: null });

            await expect(
                firstValueFrom(
                    service.updateCookbookFlag(1, { flag: 'is_promoted', value: true })
                )
            ).resolves.toEqual(response);
            expect(mockSupabaseService.functions.invoke).toHaveBeenCalledWith(
                'admin/cookbooks/1/flags',
                {
                    method: 'PATCH',
                    body: { flag: 'is_promoted', value: true },
                }
            );
        });

        it('ustawia okładkę przez POST i propaguje błędy oraz pustą odpowiedź', async () => {
            const response: SetAdminCookbookCoverResponseDto = {
                data: {
                    cookbook: {
                        ...createdResponse.data,
                        cover_image_path: 'cover.webp',
                        cover_recipe_id: 4,
                    },
                    recipes: [],
                },
            };
            mockSupabaseService.functions.invoke.mockResolvedValue({ data: response, error: null });

            await expect(firstValueFrom(service.setCookbookCover(1, { recipe_id: 4 }))).resolves.toEqual(response);
            expect(mockSupabaseService.functions.invoke).toHaveBeenCalledWith(
                'admin/cookbooks/1/cover',
                { method: 'POST', body: { recipe_id: 4 } }
            );

            mockSupabaseService.functions.invoke.mockResolvedValue({
                data: null,
                error: { message: 'Forbidden', status: 403 },
            });
            await expect(firstValueFrom(service.setCookbookCover(1, { recipe_id: 4 }))).rejects.toMatchObject({
                status: 403,
            });

            mockSupabaseService.functions.invoke.mockResolvedValue({ data: null, error: null });
            await expect(firstValueFrom(service.setCookbookCover(1, { recipe_id: 4 }))).rejects.toThrow(
                'Nie udało się zapisać okładki.'
            );
        });

        it('ustawia kolor tytułu przez PATCH', async () => {
            const response: UpdateAdminCookbookColorResponseDto = {
                data: {
                    cookbook: {
                        ...createdResponse.data,
                        subtitle: 'Smaki domu',
                        title_color: '#ABCDEF',
                        cover_image_path: null,
                        cover_recipe_id: null,
                    },
                    recipes: [],
                },
            };
            mockSupabaseService.functions.invoke.mockResolvedValue({ data: response, error: null });

            await expect(
                firstValueFrom(service.updateCookbookTitleColor(1, { title_color: '#ABCDEF' }))
            ).resolves.toEqual(response);
            expect(mockSupabaseService.functions.invoke).toHaveBeenCalledWith(
                'admin/cookbooks/1/title-color',
                { method: 'PATCH', body: { title_color: '#ABCDEF' } }
            );
        });

        it('generuje i zapisuje okładkę AI przez właściwe endpointy', async () => {
            const generated: GenerateAdminCookbookAiCoverResponseDto = {
                data: { image: { mime_type: 'image/png', data_base64: 'AAAA' } },
            };
            const saved: SetAdminCookbookAiCoverResponseDto = {
                data: {
                    cookbook: {
                        ...createdResponse.data,
                        title_color: '#FFFFFF',
                        cover_image_path: 'cookbooks/1/cover.png',
                        cover_recipe_id: null,
                    },
                    recipes: [],
                },
            };
            mockSupabaseService.functions.invoke
                .mockResolvedValueOnce({ data: generated, error: null })
                .mockResolvedValueOnce({ data: saved, error: null });

            await expect(firstValueFrom(service.generateAiCookbookCover(1))).resolves.toEqual(generated);
            await expect(
                firstValueFrom(service.saveAiCookbookCover(1, {
                    image: generated.data.image,
                    title_color: '#FFFFFF',
                }))
            ).resolves.toEqual(saved);
            expect(mockSupabaseService.functions.invoke).toHaveBeenNthCalledWith(
                1,
                'admin/cookbooks/1/ai-cover/generate',
                { method: 'POST', body: {} }
            );
            expect(mockSupabaseService.functions.invoke).toHaveBeenNthCalledWith(
                2,
                'admin/cookbooks/1/ai-cover',
                {
                    method: 'POST',
                    body: { image: generated.data.image, title_color: '#FFFFFF' },
                }
            );

            mockSupabaseService.functions.invoke.mockResolvedValueOnce({
                data: null,
                error: { message: 'Timeout', status: 504 },
            });
            await expect(firstValueFrom(service.generateAiCookbookCover(1))).rejects.toMatchObject({
                message: 'Timeout',
                status: 504,
            });
            mockSupabaseService.functions.invoke.mockResolvedValueOnce({
                data: null,
                error: { message: 'Forbidden', status: 403 },
            });
            await expect(firstValueFrom(service.saveAiCookbookCover(1, {
                image: generated.data.image,
                title_color: '#FFFFFF',
            }))).rejects.toMatchObject({ status: 403 });
        });

        it('generuje i zapisuje tekst książki z bazowymi wartościami', async () => {
            const generated: GenerateAdminCookbookTextResponseDto = {
                data: { subtitle: 'Nowy podtytuł', description: 'Nowy opis' },
            };
            const saved: UpdateAdminCookbookTextsResponseDto = {
                data: {
                    cookbook: {
                        ...createdResponse.data,
                        subtitle: generated.data.subtitle,
                        description: generated.data.description,
                        title_color: '#000000',
                        cover_image_path: null,
                        cover_recipe_id: null,
                    },
                    recipes: [],
                },
            };
            mockSupabaseService.functions.invoke
                .mockResolvedValueOnce({ data: generated, error: null })
                .mockResolvedValueOnce({ data: saved, error: null });

            await expect(firstValueFrom(service.generateCookbookAiText(1))).resolves.toEqual(generated);
            await expect(firstValueFrom(service.saveCookbookAiText(1, {
                subtitle: '  dokładnie  ',
                description: 'opis',
                expected_subtitle: 'Stary podtytuł',
                expected_description: 'Stary opis',
            }))).resolves.toEqual(saved);
            expect(mockSupabaseService.functions.invoke).toHaveBeenNthCalledWith(
                1,
                'admin/cookbooks/1/ai-text/generate',
                { method: 'POST', body: {} }
            );
            expect(mockSupabaseService.functions.invoke).toHaveBeenNthCalledWith(
                2,
                'admin/cookbooks/1/ai-text',
                {
                    method: 'POST',
                    body: {
                        subtitle: '  dokładnie  ',
                        description: 'opis',
                        expected_subtitle: 'Stary podtytuł',
                        expected_description: 'Stary opis',
                    },
                }
            );
        });
    });

    describe('getRecipes()', () => {
        const response: GetAdminRecipesResponseDto = {
            data: [],
            pagination: { currentPage: 1, pageSize: 25, totalPages: 0, totalItems: 0 },
            sorting: { sort_by: 'created_at', sort_dir: 'desc' },
        };

        it('powinien wysłać parametry sortowania i paginacji', async () => {
            mockSupabaseService.functions.invoke.mockResolvedValue({ data: response, error: null });

            await expect(
                firstValueFrom(
                    service.getRecipes({
                        page: 1,
                        page_size: 25,
                        sort_by: 'created_at',
                        sort_dir: 'desc',
                    })
                )
            ).resolves.toEqual(response);
            expect(mockSupabaseService.functions.invoke).toHaveBeenCalledWith(
                'admin/recipes?page=1&page_size=25&sort_by=created_at&sort_dir=desc',
                { method: 'GET' }
            );
        });

        it('powinien wysłać pojedynczy parametr page', async () => {
            mockSupabaseService.functions.invoke.mockResolvedValue({ data: response, error: null });
            await firstValueFrom(service.getRecipes({ page: 2 }));
            expect(mockSupabaseService.functions.invoke).toHaveBeenCalledWith('admin/recipes?page=2', {
                method: 'GET',
            });
        });

        it('powinien wysłać pojedynczy parametr sort_by', async () => {
            mockSupabaseService.functions.invoke.mockResolvedValue({ data: response, error: null });
            await firstValueFrom(service.getRecipes({ sort_by: 'name' }));
            expect(mockSupabaseService.functions.invoke).toHaveBeenCalledWith('admin/recipes?sort_by=name', {
                method: 'GET',
            });
        });

        it('powinien wysłać sortowanie po liczbie wejść', async () => {
            mockSupabaseService.functions.invoke.mockResolvedValue({ data: response, error: null });
            await firstValueFrom(service.getRecipes({ sort_by: 'visit_count', sort_dir: 'asc' }));
            expect(mockSupabaseService.functions.invoke).toHaveBeenCalledWith(
                'admin/recipes?sort_by=visit_count&sort_dir=asc',
                { method: 'GET' }
            );
        });

        it('powinien wysłać pusty query bez parametrów', async () => {
            mockSupabaseService.functions.invoke.mockResolvedValue({ data: response, error: null });
            await firstValueFrom(service.getRecipes({}));
            expect(mockSupabaseService.functions.invoke).toHaveBeenCalledWith('admin/recipes', {
                method: 'GET',
            });
        });

        it('powinien wysłać pojedynczy page_size i sort_dir', async () => {
            mockSupabaseService.functions.invoke.mockResolvedValue({ data: response, error: null });
            await firstValueFrom(service.getRecipes({ page_size: 50 }));
            expect(mockSupabaseService.functions.invoke).toHaveBeenCalledWith(
                'admin/recipes?page_size=50',
                { method: 'GET' }
            );
            mockSupabaseService.functions.invoke.mockResolvedValue({ data: response, error: null });
            await firstValueFrom(service.getRecipes({ sort_dir: 'asc' }));
            expect(mockSupabaseService.functions.invoke).toHaveBeenCalledWith(
                'admin/recipes?sort_dir=asc',
                { method: 'GET' }
            );
        });

        it('powinien zgłosić błąd przy braku data', async () => {
            mockSupabaseService.functions.invoke.mockResolvedValue({ data: null, error: null });
            await expect(firstValueFrom(service.getRecipes({}))).rejects.toThrow(
                'Nie udało się pobrać listy przepisów publicznych'
            );
        });

        it('powinien użyć domyślnego komunikatu błędu', async () => {
            mockSupabaseService.functions.invoke.mockResolvedValue({
                data: null,
                error: { message: '' },
            });
            await expect(firstValueFrom(service.getRecipes({}))).rejects.toMatchObject({
                message: 'Błąd pobierania listy przepisów publicznych',
                status: 500,
            });
        });

        it('powinien przenieść status błędu API także z context', async () => {
            mockSupabaseService.functions.invoke.mockResolvedValue({
                data: null,
                error: { message: 'Forbidden', context: { status: 403 } },
            });
            await expect(firstValueFrom(service.getRecipes({}))).rejects.toMatchObject({
                status: 403,
            });
            mockSupabaseService.functions.invoke.mockResolvedValue({
                data: null,
                error: { message: 'Server error' },
            });
            await expect(firstValueFrom(service.getRecipes({}))).rejects.toMatchObject({
                status: 500,
            });
        });
    });

    describe('getRecipeIngredients()', () => {
        const recipeId = 42;
        const response: GetAdminRecipeIngredientsResponseDto = {
            recipe_id: recipeId,
            recipe_name: 'Zupa',
            variant_name: null,
            ingredients: [],
            normalized_ingredients_status: 'READY',
            normalized_names: [],
        };

        it('wywołuje dokładny endpoint GET', async () => {
            mockSupabaseService.functions.invoke.mockResolvedValue({ data: response, error: null });
            await expect(firstValueFrom(service.getRecipeIngredients(recipeId))).resolves.toEqual(response);
            expect(mockSupabaseService.functions.invoke).toHaveBeenCalledWith(
                'admin/recipes/42/ingredients',
                { method: 'GET' }
            );
        });

        it('propaguje błąd API i pustą odpowiedź', async () => {
            mockSupabaseService.functions.invoke.mockResolvedValue({
                data: null,
                error: { message: 'Not found', status: 404 },
            });
            await expect(firstValueFrom(service.getRecipeIngredients(recipeId))).rejects.toMatchObject({
                message: 'Not found',
                status: 404,
            });

            mockSupabaseService.functions.invoke.mockResolvedValue({ data: null, error: null });
            await expect(firstValueFrom(service.getRecipeIngredients(recipeId))).rejects.toThrow(
                'Nie udało się pobrać składników przepisu'
            );
        });
    });

    describe('getRecipeVisits()', () => {
        const response: GetAdminRecipeDetailVisitsResponseDto = {
            data: [],
            pagination: {
                currentPage: 1,
                pageSize: 25,
                totalPages: 0,
                totalItems: 0,
            },
        };

        it('wywołuje dokładny endpoint GET z query stringiem i zwraca dane', async () => {
            mockSupabaseService.functions.invoke.mockResolvedValue({ data: response, error: null });

            await expect(
                firstValueFrom(service.getRecipeVisits(42, { page: 2, page_size: 50 }))
            ).resolves.toEqual(response);
            expect(mockSupabaseService.functions.invoke).toHaveBeenCalledWith(
                'admin/recipes/42/visits?page=2&page_size=50',
                { method: 'GET' }
            );
        });

        it.each([401, 403, 404, 500])('propaguje błąd HTTP %s', async (status) => {
            mockSupabaseService.functions.invoke.mockResolvedValue({
                data: null,
                error: { message: `error-${status}`, status },
            });

            await expect(firstValueFrom(service.getRecipeVisits(42))).rejects.toMatchObject({
                message: `error-${status}`,
                status,
            });
        });

        it('zgłasza błąd dla pustej odpowiedzi', async () => {
            mockSupabaseService.functions.invoke.mockResolvedValue({ data: null, error: null });

            await expect(firstValueFrom(service.getRecipeVisits(42))).rejects.toThrow(
                'Nie udało się pobrać wejść.'
            );
        });
    });

    describe('recipe cookbook targets', () => {
        const targets: GetAdminCookbookRecipeTargetsResponseDto = {
            data: [
                { id: 2, title: 'Śniadania', is_published: true, in_cookbook: false },
                { id: 1, title: 'Zupy', is_published: false, in_cookbook: true },
            ],
        };
        const added: AddAdminRecipeToCookbooksResponseDto = {
            added_cookbook_ids: [2],
        };

        it('wywołuje GET oraz POST z recipe_id i cookbook_ids', async () => {
            mockSupabaseService.functions.invoke
                .mockResolvedValueOnce({ data: targets, error: null })
                .mockResolvedValueOnce({ data: added, error: null });

            await expect(firstValueFrom(service.getRecipeCookbookTargets(42))).resolves.toEqual(targets);
            await expect(
                firstValueFrom(service.addRecipeToCookbooks(42, { cookbook_ids: [2] }))
            ).resolves.toEqual(added);

            expect(mockSupabaseService.functions.invoke).toHaveBeenNthCalledWith(
                1,
                'admin/recipes/42/cookbooks',
                { method: 'GET' }
            );
            expect(mockSupabaseService.functions.invoke).toHaveBeenNthCalledWith(
                2,
                'admin/recipes/42/cookbooks',
                { method: 'POST', body: { recipe_id: 42, cookbook_ids: [2] } }
            );
        });

        it.each([401, 403, 409, 500])('mapuje status %s', async (status) => {
            mockSupabaseService.functions.invoke.mockResolvedValue({
                data: null,
                error: { message: `error-${status}`, status },
            });
            await expect(firstValueFrom(service.getRecipeCookbookTargets(42))).rejects.toMatchObject({
                status,
                message: `error-${status}`,
            });
        });

        it('zgłasza błąd braku odpowiedzi POST', async () => {
            mockSupabaseService.functions.invoke.mockResolvedValue({ data: null, error: null });
            await expect(
                firstValueFrom(service.addRecipeToCookbooks(42, { cookbook_ids: [1] }))
            ).rejects.toThrow('Nie udało się dodać przepisu.');
        });
    });

    describe('normalizeRecipeIngredients()', () => {
        it('wywołuje dokładny endpoint POST', async () => {
            const response: AdminRecipeIngredientsNormalizationResponseDto = {
                recipe_id: 42,
                status: 'PENDING',
            };
            mockSupabaseService.functions.invoke.mockResolvedValue({ data: response, error: null });

            await expect(firstValueFrom(service.normalizeRecipeIngredients(42))).resolves.toEqual(
                response
            );
            expect(mockSupabaseService.functions.invoke).toHaveBeenCalledWith(
                'admin/recipes/42/ingredients/normalize',
                { method: 'POST' }
            );
        });

        it('propaguje błąd API i pustą odpowiedź', async () => {
            mockSupabaseService.functions.invoke.mockResolvedValue({
                data: null,
                error: { message: 'Forbidden', status: 403 },
            });
            await expect(firstValueFrom(service.normalizeRecipeIngredients(42))).rejects.toMatchObject({
                message: 'Forbidden',
                status: 403,
            });

            mockSupabaseService.functions.invoke.mockResolvedValue({ data: null, error: null });
            await expect(firstValueFrom(service.normalizeRecipeIngredients(42))).rejects.toThrow(
                'Nie udało się uruchomić normalizacji składników'
            );
        });
    });

    describe('updateUserRole()', () => {
        it('powinien wysłać PATCH na poprawny endpoint z body app_role', async () => {
            const targetUserId = '7c8966c3-bc93-4bda-bcd1-bdcfd2af7b99';
            const mockResponse: UpdateAdminUserRoleResponseDto = {
                user: {
                    id: targetUserId,
                    login: 'ania@example.com',
                    username: 'ania',
                    role: 'premium',
                    created_at: '2026-04-10T12:00:00.000Z',
                    last_sign_in_at: null,
                    recipes_count: 3,
                },
            };

            mockSupabaseService.functions.invoke.mockResolvedValue({
                data: mockResponse,
                error: null,
            });

            const result = await firstValueFrom(service.updateUserRole(targetUserId, 'premium'));

            expect(result).toEqual(mockResponse);
            expect(mockSupabaseService.functions.invoke).toHaveBeenCalledWith(
                `admin/users/${targetUserId}/role`,
                {
                    method: 'PATCH',
                    body: { app_role: 'premium' },
                }
            );
        });

        it('powinien mapować błąd i status HTTP', async () => {
            mockSupabaseService.functions.invoke.mockResolvedValue({
                data: null,
                error: { message: 'Conflict', status: 409 },
            });

            await expect(
                firstValueFrom(
                    service.updateUserRole('7c8966c3-bc93-4bda-bcd1-bdcfd2af7b99', 'user')
                )
            ).rejects.toMatchObject({
                message: 'Conflict',
                status: 409,
            });
        });

        it('powinien rzucić błąd gdy odpowiedź nie zawiera data', async () => {
            mockSupabaseService.functions.invoke.mockResolvedValue({
                data: null,
                error: null,
            });

            await expect(
                firstValueFrom(
                    service.updateUserRole('7c8966c3-bc93-4bda-bcd1-bdcfd2af7b99', 'admin')
                )
            ).rejects.toThrow('Nie udało się zaktualizować roli użytkownika');
        });
    });
});

describe('AdminApiService PS-157 image origin', () => {
    it('scen. 7/8: wysyła PATCH klasyfikacji zdjęcia i propaguje konflikt', async () => {
        const invoke = vi.fn().mockResolvedValue({
            data: { recipe_id: 7, image_origin: 'full_visualization', image_origin_locked: true } satisfies AdminRecipeImageOriginResponseDto,
            error: null,
        });
        TestBed.resetTestingModule();
        await TestBed.configureTestingModule({
            providers: [AdminApiService, { provide: SupabaseService, useValue: { functions: { invoke } } }],
        }).compileComponents();
        const service = TestBed.inject(AdminApiService);
        await expect(firstValueFrom(service.setRecipeImageOrigin(7, 'full_visualization'))).resolves.toMatchObject({
            recipe_id: 7,
        });
        expect(invoke).toHaveBeenCalledWith('admin/recipes/7/image-origin', {
            method: 'PATCH', body: { image_origin: 'full_visualization' },
        });
        invoke.mockResolvedValue({ data: null, error: { message: 'Conflict', status: 409 } });
        await expect(firstValueFrom(service.setRecipeImageOrigin(7, 'photography'))).rejects.toMatchObject({ status: 409 });
    });
});
