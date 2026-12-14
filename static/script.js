
document.addEventListener('DOMContentLoaded', () => {

    const teamSelector = document.getElementById('teamSelector1');
    const playerSelect = document.getElementById('player-select');
    const typeToggles = document.querySelectorAll(
        'input[name="player_type_toggle"]'
    );
    const hiddenTypeInput = document.getElementById('active-player-type');

    const analysisItemsSelect = document.getElementById('analysisItems');
    const analyzeButton = document.getElementById('analyzeButton');

    const playerSearchInput = document.getElementById('player-search-input');
    const playerSearchButton = document.getElementById('player-search-button');
    const playerSearchResults = document.getElementById('player-search-results');
    const playerSearchStatus = document.getElementById('player-search-status');

    const searchSelectedPlayers = new Map();

    function currentPlayerType() {
        return document.querySelector(
            'input[name="player_type_toggle"]:checked'
        ).value;
    }

    function validateForm() {
        const hasPlayer = Array.from(playerSelect.selectedOptions)
            .some(option => option.value);

        const hasItem = analysisItemsSelect.selectedOptions.length > 0;

        analyzeButton.disabled = !(hasPlayer && hasItem);
    }

    function appendSearchSelectedPlayers() {
        const selectedType = currentPlayerType();

        const savedPlayers = Array.from(searchSelectedPlayers.entries())
            .filter(([key]) => key.startsWith(selectedType + ':'))
            .map(([, player]) => player);

        const existingIds = new Set(
            Array.from(playerSelect.options).map(option => option.value)
        );

        savedPlayers.forEach(player => {
            let option = Array.from(playerSelect.options)
                .find(item => item.value === player.id);

            if (!option) {
                option = document.createElement('option');
                option.value = player.id;
                option.textContent = player.label;
                playerSelect.appendChild(option);
            }

            option.selected = true;
        });
    }

    async function updatePlayers() {

        const startYear = document.querySelector(
            'select[name="start_year"]'
        ).value;

        const endYear = document.querySelector(
            'select[name="end_year"]'
        ).value;

        const selectedType = currentPlayerType();

        hiddenTypeInput.value = selectedType;

        const teamIds = Array.from(teamSelector.selectedOptions)
            .map(option => option.value);

        if (teamIds.length === 0) {
            playerSelect.innerHTML = '';
            appendSearchSelectedPlayers();
            validateForm();
            return;
        }

        playerSelect.innerHTML = '<option>読み込み中...</option>';

        const params = new URLSearchParams();

        teamIds.forEach(team => {
            params.append('team_ids', team);
        });

        params.append('start_year', startYear);
        params.append('end_year', endYear);
        params.append('player_type', selectedType);

        try {
            const response = await fetch(
                `/get_players?${params.toString()}`
            );

            if (!response.ok) {
                throw new Error('選手一覧の取得に失敗しました');
            }

            const groups = await response.json();

            playerSelect.innerHTML = '';

            function makeOption(player) {
                const option = document.createElement('option');
                option.value = player.id;
                option.textContent = player.name;
                return option;
            }

            if (groups.length === 1) {
                groups[0].players.forEach(player => {
                    playerSelect.appendChild(makeOption(player));
                });
            } else {
                groups.forEach(group => {
                    const optgroup = document.createElement('optgroup');
                    optgroup.label = group.team_name;

                    group.players.forEach(player => {
                        optgroup.appendChild(makeOption(player));
                    });

                    playerSelect.appendChild(optgroup);
                });
            }

            appendSearchSelectedPlayers();
            validateForm();

        } catch (error) {
            console.error(error);
            playerSelect.innerHTML =
                '<option value="">選手一覧の取得に失敗しました</option>';
        }
    }

    async function searchPlayers() {

        const query = playerSearchInput.value.trim();

        if (!query) {
            playerSearchStatus.textContent =
                '選手名を入力してください。';
            playerSearchResults.innerHTML = '';
            return;
        }

        const selectedType = currentPlayerType();

        playerSearchStatus.textContent = '検索しています...';
        playerSearchResults.innerHTML = '';

        try {
            const params = new URLSearchParams({
                q: query,
                player_type: selectedType
            });

            const response = await fetch(
                `/search_players?${params.toString()}`
            );

            if (!response.ok) {
                throw new Error('検索に失敗しました');
            }

            const players = await response.json();

            playerSearchResults.innerHTML = '';

            if (players.length === 0) {
                playerSearchStatus.textContent =
                    '該当する選手が見つかりませんでした。';
                return;
            }

            playerSearchStatus.textContent =
                `${players.length}件見つかりました。選手を選択してください。`;

            players.forEach(player => {

                const button = document.createElement('button');
                button.type = 'button';
                button.className = 'player-search-result';

                const main = document.createElement('span');
                main.textContent = player.name;
                button.appendChild(main);

                const details = document.createElement('small');
                details.textContent =
                    `登録名：${player.aliases.join(' / ')}｜` +
                    `${player.first_year ?? '?'}〜${player.last_year ?? '?'}年｜` +
                    `${(player.teams || []).join('・')}`;

                button.appendChild(details);

                button.addEventListener('click', () => {

                    const key = `${selectedType}:${player.id}`;

                    const label =
                        `${player.name}（登録名：${player.aliases.join(' / ')}）`;

                    searchSelectedPlayers.set(key, {
                        id: player.id,
                        label: label
                    });

                    let option = Array.from(playerSelect.options)
                        .find(item => item.value === player.id);

                    if (!option) {
                        option = document.createElement('option');
                        option.value = player.id;
                        option.textContent = label;
                        playerSelect.appendChild(option);
                    }

                    option.selected = true;

                    validateForm();

                    playerSearchStatus.textContent =
                        `${player.name}を選手一覧に追加しました。`;
                });

                playerSearchResults.appendChild(button);
            });

        } catch (error) {
            console.error('選手検索エラー:', error);

            playerSearchStatus.textContent =
                '検索中にエラーが発生しました。';
        }
    }

    function updateAnalysisItems(selectedType) {

        fetch(`/get_items?player_type=${selectedType}`)
            .then(response => response.json())
            .then(items => {

                analysisItemsSelect.innerHTML = '';

                items.forEach(item => {
                    const option = document.createElement('option');
                    option.value = item;
                    option.textContent = item;
                    analysisItemsSelect.appendChild(option);
                });

                validateForm();
            })
            .catch(error => {
                console.error('分析項目取得エラー:', error);
            });
    }

    // 選手名検索
    playerSearchButton.addEventListener('click', searchPlayers);

    playerSearchInput.addEventListener('keydown', event => {
        if (event.key === 'Enter') {
            event.preventDefault();
            searchPlayers();
        }
    });

    // チーム変更
    teamSelector.addEventListener('change', updatePlayers);

    // 選手変更
    playerSelect.addEventListener('change', () => {

        const selectedType = currentPlayerType();

        const selectedIds = new Set(
            Array.from(playerSelect.selectedOptions)
                .map(option => option.value)
        );

        for (const [key, player] of searchSelectedPlayers.entries()) {

            if (
                key.startsWith(selectedType + ':') &&
                !selectedIds.has(player.id)
            ) {
                searchSelectedPlayers.delete(key);
            }
        }

        validateForm();
    });

    // 分析項目変更
    analysisItemsSelect.addEventListener('change', () => {

        if (analysisItemsSelect.selectedOptions.length > 2) {

            alert('分析項目は２つまで選択できます');

            const selectedOptions =
                Array.from(analysisItemsSelect.selectedOptions);

            selectedOptions[selectedOptions.length - 1].selected = false;
        }

        validateForm();
    });

    // 年度変更
    document.querySelector(
        'select[name="start_year"]'
    ).addEventListener('change', updatePlayers);

    document.querySelector(
        'select[name="end_year"]'
    ).addEventListener('change', updatePlayers);

    // 打者・投手切り替え
    typeToggles.forEach(toggle => {

        toggle.addEventListener('change', event => {

            const newType = event.target.value;

            playerSearchResults.innerHTML = '';
            playerSearchStatus.textContent = '';

            updatePlayers();
            updateAnalysisItems(newType);
        });
    });

    validateForm();
});
