(function () {
    'use strict';

    if (window.lampa_random_movie_ready) return;
    window.lampa_random_movie_ready = true;

    var STORAGE_KEY = 'random_movie_filters';

    var TYPES = [
        { title: 'Фильм', value: 'movie' },
        { title: 'Сериал', value: 'tv' }
    ];

    var GENRES = [
        { title: 'Любой жанр', value: '' },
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
        { title: 'Любая страна', value: '' },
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
        var saved = Lampa.Storage.get(STORAGE_KEY, {});
        return {
            type: saved.type || 'movie',
            genre: saved.genre || '',
            country: saved.country || '',
            rating: saved.rating || ''
        };
    }

    function saveFilters(filters) {
        Lampa.Storage.set(STORAGE_KEY, filters);
    }

    function findTitle(list, value) {
        for (var i = 0; i < list.length; i++) {
            if (list[i].value === value) return list[i].title;
        }
        return list[0].title;
    }

    function addStyles() {
        var css = `
            <style id="random-movie-style">
                .rm-wrap {
                    padding: 1.5em 2em;
                    display: flex;
                    flex-direction: column;
                    gap: 1.5em;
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
                    padding: 0.8em 1.3em;
                    border-radius: 0.5em;
                    font-size: 1.05em;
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
                    font-size: 1.1em;
                    opacity: 0.8;
                    display: flex;
                    gap: 1.2em;
                }
                .rm-overview {
                    font-size: 1.05em;
                    line-height: 1.45;
                    opacity: 0.9;
                    max-width: 55em;
                }
                .rm-actions {
                    display: flex;
                    gap: 1em;
                    margin-top: 0.5em;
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

        function buildQuery(page) {
            var params = [
                'api_key=' + Lampa.TMDB.key(),
                'language=' + Lampa.Storage.get('language', 'ru'),
                'sort_by=popularity.desc',
                'include_adult=false',
                'page=' + page
            ];

            if (filters.genre) {
                var genreObj = null;
                for (var i = 0; i < GENRES.length; i++) {
                    if (GENRES[i].value === filters.genre) {
                        genreObj = GENRES[i];
                        break;
                    }
                }
                var genreId = (filters.type === 'tv' && genreObj && genreObj.tv) ? genreObj.tv : filters.genre;
                params.push('with_genres=' + genreId);
            }

            if (filters.country) {
                params.push('with_origin_country=' + filters.country);
            }

            if (filters.rating) {
                params.push('vote_average.gte=' + filters.rating);
                params.push('vote_count.gte=50');
            }

            return Lampa.TMDB.api('discover/' + filters.type + '?' + params.join('&'));
        }

        function fetchRandomMovie() {
            Lampa.Loading.start(function () {
                network.clear();
            });

            network.silent(buildQuery(1), function (data) {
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
                    network.silent(buildQuery(randomPage), function (pageData) {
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

        function pickFromResults(results) {
            var idx = Math.floor(Math.random() * results.length);
            currentMovie = results[idx];
            render();
        }

        function openSelect(title, items, currentValue, onSelect) {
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

            var filtersRow = $('<div class="rm-filters"></div>');

            var btnType = $('<div class="rm-btn selector">Тип: ' + findTitle(TYPES, filters.type) + '</div>');
            var btnGenre = $('<div class="rm-btn selector">Жанр: ' + findTitle(GENRES, filters.genre) + '</div>');
            var btnCountry = $('<div class="rm-btn selector">Страна: ' + findTitle(COUNTRIES, filters.country) + '</div>');
            var btnRating = $('<div class="rm-btn selector">Рейтинг: ' + findTitle(RATINGS, filters.rating) + '</div>');
            var btnSearch = $('<div class="rm-btn rm-btn--primary selector">Найти случайный</div>');

            btnType.on('hover:enter', function () {
                openSelect('Тип контента', TYPES, filters.type, function (val) { filters.type = val; });
            });
            btnGenre.on('hover:enter', function () {
                openSelect('Жанр', GENRES, filters.genre, function (val) { filters.genre = val; });
            });
            btnCountry.on('hover:enter', function () {
                openSelect('Страна', COUNTRIES, filters.country, function (val) { filters.country = val; });
            });
            btnRating.on('hover:enter', function () {
                openSelect('Минимальный рейтинг', RATINGS, filters.rating, function (val) { filters.rating = val; });
            });
            btnSearch.on('hover:enter', function () {
                fetchRandomMovie();
            });

            filtersRow.append(btnType, btnGenre, btnCountry, btnRating, btnSearch);
            html.append(filtersRow);

            if (currentMovie) {
                var title = currentMovie.title || currentMovie.name || 'Без названия';
                var date = currentMovie.release_date || currentMovie.first_air_date || '';
                var year = date ? date.slice(0, 4) : '';
                var rating = currentMovie.vote_average ? currentMovie.vote_average.toFixed(1) : '—';
                var posterUrl = currentMovie.poster_path
                    ? Lampa.TMDB.image('t/p/w500' + currentMovie.poster_path)
                    : './img/img_broken.svg';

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
                var btnWatch = $('<div class="rm-btn rm-btn--primary selector">Смотреть (открыть карточку)</div>');
                var btnNext = $('<div class="rm-btn selector">Другой вариант</div>');

                btnWatch.on('hover:enter', openMovieCard);
                btnNext.on('hover:enter', fetchRandomMovie);

                actionsEl.append(btnWatch, btnNext);
                infoEl.append(actionsEl);
                resultBox.append(posterEl, infoEl);
                html.append(resultBox);
            } else {
                html.append('<div class="rm-empty">Выберите фильтры и нажмите «Найти случайный»</div>');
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
