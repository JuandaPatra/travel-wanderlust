$(document).ready(function() {
    // --- Initialization ---

    // Datepickers
    $("#startDate").datepicker({
        dateFormat: "yy-mm-dd",
        minDate: 0,
        onSelect: function(selected) {
            $("#endDate").datepicker("option", "minDate", selected);
        }
    });

    $("#endDate").datepicker({
        dateFormat: "yy-mm-dd",
        onSelect: function(selected) {
            $("#startDate").datepicker("option", "maxDate", selected);
        }
    });

    // Load recent trips on startup
    loadRecentTrips();

    // --- Event Handlers ---

    // Create Trip
    $("#create-trip-form").on("submit", function(e) {
        e.preventDefault();
        
        const tripData = {
            destination: $("#destination").val(),
            startDate: $("#startDate").val(),
            endDate: $("#endDate").val()
        };

        $.ajax({
            url: '/api/trips',
            method: 'POST',
            contentType: 'application/json',
            data: JSON.stringify(tripData),
            success: function(trip) {
                // Redirect to details page
                window.location.href = `itinerary.html?id=${trip.id}`;
            },
            error: function(err) {
                alert("Error creating trip: " + err.responseJSON.error);
            }
        });
    });

    // --- Functions ---

    function loadRecentTrips() {
        $.get('/api/trips', function(trips) {
            const $list = $("#trips-list");
            $list.empty();
            trips.forEach(t => {
                const $pill = $(`
                    <div class="trip-pill">
                        <strong>${t.destination}</strong><br>
                        <small>${t.startDate}</small>
                    </div>
                `);
                $pill.click(() => {
                    window.location.href = `itinerary.html?id=${t.id}`;
                });
                $list.append($pill);
            });
        });
    }
});
