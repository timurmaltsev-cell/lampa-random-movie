(function () {
    'use strict';

    if (window.lampa_random_movie_ready) return;
    window.lampa_random_movie_ready = true;

    var STORAGE_FILTERS = 'random_movie_filters_v2';
    var STORAGE_RATINGS = 'random_movie_ratings_v1';
    var STORAGE_AI = 'random_movie_ai_v1';

    var TYPES = [
        { title: 'Фильм', value: 'movie' },
        { title: 'Сериал', value: 'tv' }
    ];

    var GENRES = [
        { title: 'Боевик', value: '28', tv: '10759' },
        { title: 'Приключения', value: '12', tv: '10759' },
        { title: 'Мультфильм', value: '16' },
        { title: 'Комедия', value: '35' },
        { title: 'Криминал', value: '80' },
        { title: 'Документальный', value: '99' },
        { title: 'Драма', value: '18' },
        { title: 'Семейный', value: '10751' },
        { title: 'Фэнтези', value: '14', tv: '10765' },
        { title: 'История', value: '36' },
        { title: 'Ужасы', value: '27' },
        { title: 'Детектив', value: '9648' },
        { title: 'Мелодрама', value: '10749' },
        { title: 'Фантастика', value: '878', tv: '10765' },
        { title: 'Триллер', value: '53' }
    ];

    var COUNTRIES = [
        { title: 'Россия', value: 'RU' },
        { title: 'США', value: 'US' },
        { title: 'Великобритания', value: 'GB' },
        { title: 'Франция', value: 'FR' },
        { title: 'Германия', value: 'DE' },
        { title: 'Южная Корея', value: 'KR' },
        { title: 'Япония', value: 'JP' },
        { title: 'Испания', value: 'ES' },
        { title: 'Италия', value: 'IT' },
        { title: 'Канада', value: 'CA' },
        { title: 'Индия', value: 'IN' }
    ];

    var RATINGS = [
        { title: 'Любой рейтинг', value: '' },
        { title: 'От 5.0', value: '5' },
        { title: 'От 6.0', value: '6' },
        { title: 'От 7.0', value: '7' },
        { title: 'От 8.0', value: '8' }
    ];

    function getFilters() {
        var saved = Lampa.Storage.get(STORAGE_FILTERS, {});
        return {
            type: saved.type || 'movie',
            genres: Array.isArray(saved.genres) ? saved.genres : [],
            countries: Array.isArray(saved.countries) ? saved.countries : [],
            rating: saved.rating || ''
        };
    }

    function saveFilters(filters) {
        Lampa.Storage.set(STORAGE_FILTERS, filters);
    }

    function getAIConfig() {
        var saved = Lampa.Storage.get(STORAGE_AI, {});
        return {
            enabled: Boolean(saved.enabled),
            endpoint: saved.endpoint || 'https://openrouter.ai/api/v1/chat/completions',
            apiKey: saved.apiKey || '',
            model: saved.model || 'google/gemini-4-hydrogen'
        };
    }

    function saveAIConfig(cfg) {
        Lampa.Storage.set(STORAGE_AI, cfg);
    }

    function getRatings() {
        return Lampa.Storage.get(STORAGE_RATINGS, {});
    }

    function setMovieRating(movie, vote) {
        var ratings = getRatings();
        ratings[movie.id] = {
            vote: vote,
            genres: movie.genre_ids || [],
            title: movie.title || movie.name || '',
            year: (movie.release_date || movie.first_air_date || '').slice(0, 4)
        };
        Lampa.Storage.set(STORAGE_RATINGS, ratings);
    }

    function getGenreWeights() {
        var ratings = getRatings();
        var weights = {};
        Object.keys(ratings).forEach(function (id) {
            var item = ratings[id];
            var delta = item.vote === 'like' ? 1 : (item.vote === 'dislike' ? -1 : 0);
            if (!delta || !Array.isArray(item.genres)) return;
            item.genres.forEach(function (gid) {
                weights[gid] = (weights[gid] || 0) + delta;
            });
        });
        return weights;
    }

    function getFavoriteGenreIds() {
        var weights = getGenreWeights();
        return Object.keys(weights)
            .filter(function (gid) { return weights[gid] > 0; })
            .sort(function (a, b) { return weights[b] - weights[a]; })
            .slice(0, 3);
    }

    function findTitle(list, value) {
        for (var i = 0; i < list.length; i++) {
            if (list[i].value === value) return list[i].title;
        }
        return list[0].title;
    }

    function formatMultiLabel(list, selectedValues, emptyLabel) {
        if (!selectedValues || !selectedValues.length) return emptyLabel;
        var titles = [];
        for (var i = 0; i < list.length; i++) {
            if (selectedValues.indexOf(list[i].value) !== -1) {
                titles.push(list[i].title);
            }
        }
        if (titles.length <= 2) return titles.join(', ');
        return titles.slice(0, 2).join(', ') + ' +' + (titles.length - 2);
    }

    function addStyles() {
        var css = `
            <style id="random-movie-style">
                .rm-wrap {
                    padding: 1.5em 2em;
                    display: flex;
                    flex-direction: column;
                    gap: 1.4em;
                }
                .rm-filters {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 0.8em;
                    align-items: center;
                }
                .rm-btn {
                    background: rgba(255, 255, 255, 0.1);
                    color: #fff;
                    padding: 0.75em 1.2em;
                    border-radius: 0.5em;
                    font-size: 1.02em;
                    cursor: pointer;
                    transition: background 0.15s, transform 0.15s;
                }
                .rm-btn.focus {
                    background: #fff;
                    color: #000;
                    transform: scale(1.03);
                }
                .rm-btn--primary {
                    background: #e50914;
                    font-weight: 600;
                }
                .rm-btn--primary.focus {
                    background: #fff;
                    color: #e50914;
                }
                .rm-btn--active {
                    background: #2e7d32;
                }
                .rm-btn--dislike {
                    background: #8e2424;
                }
                .rm-btn--ai {
                    background: #4a148c;
                }
                .rm-result {
                    display: flex;
                    gap: 2em;
                    background: rgba(255, 255, 255, 0.05);
                    padding: 1.5em;
                    border-radius: 0.8em;
                    align-items: flex-start;
                }
                .rm-poster {
                    width: 14em;
                    min-width: 14em;
                    border-radius: 0.6em;
                    overflow: hidden;
                    background: rgba(255, 255, 255, 0.08);
                }
                .rm-poster img {
                    width: 100%;
                    display: block;
                }
                .rm-info {
                    flex: 1;
                    display: flex;
                    flex-direction: column;
                    gap: 0.8em;
                }
                .rm-title {
                    font-size: 1.8em;
                    font-weight: 700;
                    line-height: 1.2;
                }
                .rm-meta {
                    font-size: 1.05em;
                    opacity: 0.85;
                    display: flex;
                    flex-wrap: wrap;
                    gap: 1.2em;
                }
                .rm-overview {
                    font-size: 1.02em;
                    line-height: 1.45;
                    opacity: 0.9;
                    max-width: 55em;
                }
                .rm-actions {
                    display: flex;
                    flex-wrap: wrap;
                    gap: 0.8em;
                    margin-top: 0.4em;
                }
                .rm-empty {
                    font-size: 1.2em;
                    opacity: 0.7;
                    padding: 2em 0;
                }
            </style>
        `;
        if (!$('#random-movie-style').length) {
            $('body').append(css);
        }
    }

    function RandomMovieComponent() {
        var network = new Lampa.Reguest();
        var scroll = new Lampa.Scroll({ mask: true, over: true });
        var html = $('<div class="rm-wrap"></div>');
        var filters = getFilters();
        var currentMovie = null;
        var destroyed = false;

        function buildQuery(page, useTasteGenres) {
            var params = [
                'api_key=' + Lampa.TMDB.key(),
                'language=' + Lampa.Storage.get('language', 'ru'),
                'sort_by=popularity.desc',
                'include_adult=false',
                'page=' + page
            ];

            if (filters.genres.length) {
                var mappedGenres = filters.genres.map(function (val) {
                    for (var i = 0; i < GENRES.length; i++) {
                        if (GENRES[i].value === val) {
                            return (filters.type === 'tv' && GENRES[i].tv) ? GENRES[i].tv : val;
                        }
                    }
                    return val;
                });
                params.push('with_genres=' + mappedGenres.join('|'));
            } else if (useTasteGenres) {
                var favs = getFavoriteGenreIds();
                if (favs.length) {
                    params.push('with_genres=' + favs.join('|'));
                }
            }

            if (filters.countries.length) {
                params.push('with_origin_country=' + filters.countries.join('|'));
            }

            if (filters.rating) {
                params.push('vote_average.gte=' + filters.rating);
                params.push('vote_count.gte=50');
            }

            return Lampa.TMDB.api('discover/' + filters.type + '?' + params.join('&'));
        }

        function fetchViaTMDB() {
            var useTaste = !filters.genres.length && Math.random() < 0.7;

            network.silent(buildQuery(1, useTaste), function (data) {
                if (destroyed) return;
                var totalPages = Math.min(data.total_pages || 0, 500);

                if (!totalPages || !data.results || !data.results.length) {
                    Lampa.Loading.stop();
                    Lampa.Noty.show('Ничего не найдено. Попробуйте смягчить фильтры.');
                    return;
                }

                var randomPage = Math.floor(Math.random() * totalPages) + 1;

                if (randomPage === 1) {
                    Lampa.Loading.stop();
                    pickFromResults(data.results);
                } else {
                    network.silent(buildQuery(randomPage, useTaste), function (pageData) {
                        if (destroyed) return;
                        Lampa.Loading.stop();
                        if (pageData.results && pageData.results.length) {
                            pickFromResults(pageData.results);
                        } else {
                            pickFromResults(data.results);
                        }
                    }, function () {
                        Lampa.Loading.stop();
                        Lampa.Noty.show('Ошибка загрузки данных TMDB');
                    });
                }
            }, function () {
                Lampa.Loading.stop();
                Lampa.Noty.show('Ошибка соединения с TMDB');
            });
        }

        function searchTMDBByTitle(title, year, fallback) {
            var params = [
                'api_key=' + Lampa.TMDB.key(),
                'language=' + Lampa.Storage.get('language', 'ru'),
                'query=' + encodeURIComponent(title),
                'include_adult=false'
            ];
            if (year) {
                params.push((filters.type === 'tv' ? 'first_air_date_year=' : 'year=') + year);
            }

            var url = Lampa.TMDB.api('search/' + filters.type + '?' + params.join('&'));
            network.silent(url, function (data) {
                if (destroyed) return;
                if (data && data.results && data.results.length) {
                    Lampa.Loading.stop();
                    currentMovie = data.results[0];
                    render();
                } else {
                    fallback();
                }
            }, fallback);
        }

        function fetchViaAI() {
            var ai = getAIConfig();
            var ratings = getRatings();
            var liked = [];
            var disliked = [];
            var watched = [];

            Object.keys(ratings).forEach(function (id) {
                var r = ratings[id];
                var label = r.title + (r.year ? ' (' + r.year + ')' : '');
                if (r.vote === 'like') liked.push(label);
                else if (r.vote === 'dislike') disliked.push(label);
                else if (r.vote === 'watched') watched.push(label);
            });

            var isSurprise = Math.random() < 0.3;
            var styleInstruction = isSurprise
                ? 'Режим СЮРПРИЗ: предложи 5 неожиданных, недооценённых или культовых картин разных эпох, чтобы расширить кругозор и избежать однообразия, но с хорошими отзывами критиков.'
                : 'Ищи картины, которые близки к понравившимся по художественному стилю, режиссуре, тональности и темам, отмечаемым в профессиональных обзорах критиков, а также с высокими оценками прессы (избегай заезженных шаблонов).';

            var prompt = [
                'Ты кинокритик. Подбери 5 вариантов (' + (filters.type === 'tv' ? 'сериалы' : 'фильмы') + ') с учётом разборов и рецензий кинокритиков.',
                styleInstruction,
                'Фильтры: жанры=' + formatMultiLabel(GENRES, filters.genres, 'любые') +
                ', страны=' + formatMultiLabel(COUNTRIES, filters.countries, 'любые') +
                ', рейтинг=' + (filters.rating ? 'от ' + filters.rating : 'любой') + '.',
                liked.length ? 'Понравились (ориентир по духу и критике): ' + liked.slice(-15).join(', ') + '.' : '',
                disliked.length ? 'Не понравились (избегать похожего по подаче): ' + disliked.slice(-15).join(', ') + '.' : '',
                watched.length ? 'Уже видел (не предлагать): ' + watched.slice(-20).join(', ') + '.' : '',
                'Верни ТОЛЬКО JSON-массив без markdown: [{"title":"Название на русском","year":"2020"}]'
            ].filter(Boolean).join('\n');

            $.ajax({
                url: ai.endpoint,
                type: 'POST',
                contentType: 'application/json',
                headers: {
                    'Authorization': 'Bearer ' + ai.apiKey
                },
                data: JSON.stringify({
                    model: ai.model,
                    messages: [{ role: 'user', content: prompt }],
                    temperature: 1.0
                }),
                success: function (res) {
                    if (destroyed) return;
                    try {
                        var text = res.choices[0].message.content;
                        var match = text.match(/\[[\s\S]*\]/);
                        var list = JSON.parse(match ? match[0] : text);
                        if (Array.isArray(list) && list.length) {
                            var pick = list[Math.floor(Math.random() * list.length)];
                            searchTMDBByTitle(pick.title, pick.year, fetchViaTMDB);
                            return;
                        }
                    } catch (e) {}
                    fetchViaTMDB();
                },
                error: function (xhr) {
                    if (destroyed) return;
                    var code = xhr ? xhr.status : 0;
                    Lampa.Noty.show('ИИ ошибка (' + code + '), подбираю через TMDB');
                    fetchViaTMDB();
                }
            });
        }

        function fetchRandomMovie() {
            Lampa.Loading.start(function () {
                network.clear();
            });

            var ai = getAIConfig();
            if (ai.enabled && ai.apiKey) {
                fetchViaAI();
            } else {
                fetchViaTMDB();
            }
        }

        function pickFromResults(results) {
            var ratings = getRatings();
            var weights = getGenreWeights();

            var unseen = results.filter(function (m) {
                return !ratings[m.id];
            });

            var pool = unseen.length ? unseen : results;

            var scored = pool.map(function (m) {
                var score = 0;
                if (Array.isArray(m.genre_ids)) {
                    m.genre_ids.forEach(function (gid) {
                        score += (weights[gid] || 0);
                    });
                }
                return { movie: m, score: score };
            });

            scored.sort(function (a, b) { return b.score - a.score; });

            var topCount = Math.max(1, Math.ceil(scored.length / 2));
            var idx = Math.floor(Math.random() * topCount);
            currentMovie = scored[idx].movie;
            render();
        }

        function openSingleSelect(title, items, currentValue, onSelect) {
            var selectItems = items.map(function (item) {
                return {
                    title: item.title,
                    value: item.value,
                    selected: item.value === currentValue
                };
            });

            Lampa.Select.show({
                title: title,
                items: selectItems,
                onSelect: function (item) {
                    onSelect(item.value);
                    saveFilters(filters);
                    render();
                },
                onBack: function () {
                    Lampa.Controller.toggle('content');
                }
            });
        }

        function openMultiSelect(title, items, selectedArray, onSave) {
            var current = selectedArray.slice();

            var selectItems = items.map(function (item) {
                return {
                    title: item.title,
                    value: item.value,
                    checkbox: true,
                    checked: current.indexOf(item.value) !== -1
                };
            });

            Lampa.Select.show({
                title: title + ' (выбор нескольких)',
                items: selectItems,
                onCheck: function (item) {
                    var idx = current.indexOf(item.value);
                    if (item.checked && idx === -1) {
                        current.push(item.value);
                    } else if (!item.checked && idx !== -1) {
                        current.splice(idx, 1);
                    }
                    onSave(current);
                    saveFilters(filters);
                },
                onBack: function () {
                    render();
                    Lampa.Controller.toggle('content');
                }
            });
        }

        function openAISettings() {
            var ai = getAIConfig();
            var items = [
                {
                    title: 'ИИ-подбор: ' + (ai.enabled ? 'Включён' : 'Выключен'),
                    action: 'toggle'
                },
                {
                    title: 'API-ключ: ' + (ai.apiKey ? '••••' + ai.apiKey.slice(-4) : 'Не задан'),
                    action: 'key'
                },
                {
                    title: 'Модель: ' + ai.model,
                    action: 'model'
                },
                {
                    title: 'Провайдер: DeepSeek (РФ без VPN)',
                    action: 'preset_deepseek'
                },
                {
                    title: 'Провайдер: OpenRouter',
                    action: 'preset_openrouter'
                },
                {
                    title: 'URL API: ' + ai.endpoint,
                    action: 'endpoint'
                }
            ];

            Lampa.Select.show({
                title: 'Настройки ИИ-подбора',
                items: items,
                onSelect: function (item) {
                    if (item.action === 'toggle') {
                        ai.enabled = !ai.enabled;
                        saveAIConfig(ai);
                        render();
                        Lampa.Controller.toggle('content');
                    } else if (item.action === 'key') {
                        Lampa.Input.edit({
                            title: 'Введите API-ключ (OpenRouter / OpenAI)',
                            value: ai.apiKey,
                            free: true,
                            nosave: true
                        }, function (val) {
                            ai.apiKey = (val || '').trim();
                            if (ai.apiKey) ai.enabled = true;
                            saveAIConfig(ai);
                            render();
                            Lampa.Controller.toggle('content');
                        });
                    } else if (item.action === 'model') {
                        Lampa.Input.edit({
                            title: 'Название модели',
                            value: ai.model,
                            free: true,
                            nosave: true
                        }, function (val) {
                            if (val && val.trim()) ai.model = val.trim();
                            saveAIConfig(ai);
                            render();
                            Lampa.Controller.toggle('content');
                        });
                    } else if (item.action === 'preset_deepseek') {
                        ai.endpoint = 'https://api.deepseek.com/v1/chat/completions';
                        ai.model = 'deepseek-chat';
                        saveAIConfig(ai);
                        Lampa.Noty.show('Выбран DeepSeek (deepseek-chat)');
                        render();
                        Lampa.Controller.toggle('content');
                    } else if (item.action === 'preset_openrouter') {
                        ai.endpoint = 'https://openrouter.ai/api/v1/chat/completions';
                        ai.model = 'google/gemini-4-hydrogen';
                        saveAIConfig(ai);
                        Lampa.Noty.show('Выбран OpenRouter');
                        render();
                        Lampa.Controller.toggle('content');
                    } else if (item.action === 'endpoint') {
                        Lampa.Input.edit({
                            title: 'URL OpenAI-совместимого API',
                            value: ai.endpoint,
                            free: true,
                            nosave: true
                        }, function (val) {
                            if (val && val.trim()) ai.endpoint = val.trim();
                            saveAIConfig(ai);
                            render();
                            Lampa.Controller.toggle('content');
                        });
                    }
                },
                onBack: function () {
                    Lampa.Controller.toggle('content');
                }
            });
        }

        function openMovieCard() {
            if (!currentMovie) return;
            Lampa.Activity.push({
                url: '',
                title: currentMovie.title || currentMovie.name,
                component: 'full',
                id: currentMovie.id,
                method: filters.type,
                card: currentMovie,
                source: 'tmdb'
            });
        }

        function render() {
            html.empty();

            var ai = getAIConfig();
            var filtersRow = $('<div class="rm-filters"></div>');

            var btnType = $('<div class="rm-btn selector">Тип: ' + findTitle(TYPES, filters.type) + '</div>');
            var btnGenre = $('<div class="rm-btn selector">Жанр: ' + formatMultiLabel(GENRES, filters.genres, 'Любой') + '</div>');
            var btnCountry = $('<div class="rm-btn selector">Страна: ' + formatMultiLabel(COUNTRIES, filters.countries, 'Любая') + '</div>');
            var btnRating = $('<div class="rm-btn selector">Рейтинг: ' + findTitle(RATINGS, filters.rating) + '</div>');
            var btnAI = $('<div class="rm-btn selector' + (ai.enabled && ai.apiKey ? ' rm-btn--ai' : '') + '">ИИ: ' + (ai.enabled && ai.apiKey ? 'Вкл' : 'Выкл') + '</div>');
            var btnSearch = $('<div class="rm-btn rm-btn--primary selector">Найти случайный</div>');

            btnType.on('hover:enter', function () {
                openSingleSelect('Тип контента', TYPES, filters.type, function (val) { filters.type = val; });
            });
            btnGenre.on('hover:enter', function () {
                openMultiSelect('Жанры', GENRES, filters.genres, function (vals) { filters.genres = vals; });
            });
            btnCountry.on('hover:enter', function () {
                openMultiSelect('Страны', COUNTRIES, filters.countries, function (vals) { filters.countries = vals; });
            });
            btnRating.on('hover:enter', function () {
                openSingleSelect('Минимальный рейтинг', RATINGS, filters.rating, function (val) { filters.rating = val; });
            });
            btnAI.on('hover:enter', openAISettings);
            btnSearch.on('hover:enter', fetchRandomMovie);

            filtersRow.append(btnType, btnGenre, btnCountry, btnRating, btnAI, btnSearch);
            html.append(filtersRow);

            if (currentMovie) {
                var title = currentMovie.title || currentMovie.name || 'Без названия';
                var date = currentMovie.release_date || currentMovie.first_air_date || '';
                var year = date ? date.slice(0, 4) : '';
                var rating = currentMovie.vote_average ? currentMovie.vote_average.toFixed(1) : '—';
                var posterUrl = currentMovie.poster_path
                    ? Lampa.TMDB.image('t/p/w500' + currentMovie.poster_path)
                    : './img/img_broken.svg';

                var userRatings = getRatings();
                var myVote = userRatings[currentMovie.id] ? userRatings[currentMovie.id].vote : '';

                var resultBox = $('<div class="rm-result"></div>');
                var posterEl = $('<div class="rm-poster"><img src="' + posterUrl + '" /></div>');
                var infoEl = $('<div class="rm-info"></div>');

                infoEl.append('<div class="rm-title">' + title + '</div>');
                infoEl.append(
                    '<div class="rm-meta">' +
                    (year ? '<span>Год: ' + year + '</span>' : '') +
                    '<span>TMDB: ★ ' + rating + '</span>' +
                    '</div>'
                );
                infoEl.append('<div class="rm-overview">' + (currentMovie.overview || 'Описание отсутствует.') + '</div>');

                var actionsEl = $('<div class="rm-actions"></div>');
                var btnWatch = $('<div class="rm-btn rm-btn--primary selector">Смотреть</div>');
                var btnNext = $('<div class="rm-btn selector">Другой вариант</div>');
                var btnLike = $('<div class="rm-btn selector' + (myVote === 'like' ? ' rm-btn--active' : '') + '">👍 Нравится</div>');
                var btnDislike = $('<div class="rm-btn selector' + (myVote === 'dislike' ? ' rm-btn--dislike' : '') + '">👎 Не нравится</div>');
                var btnWatched = $('<div class="rm-btn selector' + (myVote === 'watched' ? ' rm-btn--active' : '') + '">✓ Уже видел</div>');

                btnWatch.on('hover:enter', openMovieCard);
                btnNext.on('hover:enter', fetchRandomMovie);
                btnLike.on('hover:enter', function () {
                    setMovieRating(currentMovie, 'like');
                    Lampa.Noty.show('Оценка сохранена: учтём в следующих подборках');
                    render();
                });
                btnDislike.on('hover:enter', function () {
                    setMovieRating(currentMovie, 'dislike');
                    Lampa.Noty.show('Скрыто: подбираем другой вариант');
                    fetchRandomMovie();
                });
                btnWatched.on('hover:enter', function () {
                    setMovieRating(currentMovie, 'watched');
                    Lampa.Noty.show('Отмечено как просмотренное');
                    fetchRandomMovie();
                });

                actionsEl.append(btnWatch, btnNext, btnLike, btnDislike, btnWatched);
                infoEl.append(actionsEl);
                resultBox.append(posterEl, infoEl);
                html.append(resultBox);
            } else {
                var ratedCount = Object.keys(getRatings()).length;
                var hint = ratedCount
                    ? 'Оценено фильмов: ' + ratedCount + '. Нажмите «Найти случайный».'
                    : 'Выберите фильтры и нажмите «Найти случайный».';
                html.append('<div class="rm-empty">' + hint + '</div>');
            }

            Lampa.Controller.collectionSet(scroll.render());
            Lampa.Controller.collectionFocus(currentMovie ? html.find('.rm-actions .selector').first()[0] : btnSearch[0], scroll.render());
        }

        this.create = function () {
            addStyles();
            scroll.append(html);
            render();
            return this.render();
        };

        this.start = function () {
            Lampa.Controller.add('content', {
                toggle: function () {
                    Lampa.Controller.collectionSet(scroll.render());
                    Lampa.Controller.collectionFocus(false, scroll.render());
                },
                left: function () {
                    if (Navigator.canmove('left')) Navigator.move('left');
                    else Lampa.Controller.toggle('menu');
                },
                right: function () {
                    Navigator.move('right');
                },
                up: function () {
                    if (Navigator.canmove('up')) Navigator.move('up');
                    else Lampa.Controller.toggle('head');
                },
                down: function () {
                    Navigator.move('down');
                },
                back: function () {
                    Lampa.Activity.backward();
                }
            });
            Lampa.Controller.toggle('content');
        };

        this.pause = function () {};
        this.stop = function () {};

        this.render = function () {
            return scroll.render();
        };

        this.destroy = function () {
            destroyed = true;
            network.clear();
            scroll.destroy();
            html.remove();
        };
    }

    function initPlugin() {
        Lampa.Component.add('random_movie', RandomMovieComponent);

        var menuButton = $(
            '<li class="menu__item selector">' +
                '<div class="menu__ico">' +
                    '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
                        '<rect x="3" y="3" width="18" height="18" rx="4"/>' +
                        '<circle cx="8.5" cy="8.5" r="1.5" fill="currentColor"/>' +
                        '<circle cx="15.5" cy="8.5" r="1.5" fill="currentColor"/>' +
                        '<circle cx="12" cy="12" r="1.5" fill="currentColor"/>' +
                        '<circle cx="8.5" cy="15.5" r="1.5" fill="currentColor"/>' +
                        '<circle cx="15.5" cy="15.5" r="1.5" fill="currentColor"/>' +
                    '</svg>' +
                '</div>' +
                '<div class="menu__text">Случайный фильм</div>' +
            '</li>'
        );

        menuButton.on('hover:enter', function () {
            Lampa.Activity.push({
                url: '',
                title: 'Случайный фильм',
                component: 'random_movie',
                page: 1
            });
        });

        $('.menu .menu__list').eq(0).append(menuButton);
    }

    if (window.appready) {
        initPlugin();
    } else {
        Lampa.Listener.follow('app', function (e) {
            if (e.type === 'ready') initPlugin();
        });
    }
})();
