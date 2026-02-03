$(document).ready(function() {
    let currentTrip = null;
    let tripId = new URLSearchParams(window.location.search).get('id');

    if (!tripId) {
        alert("No Trip ID provided!");
        window.location.href = 'index.html';
        return;
    }

    // Load Trip Data
    $.get(`/api/trips/${tripId}`, function(trip) {
        currentTrip = trip;
        renderItinerary();
    }).fail(function() {
        alert("Trip not found!");
        window.location.href = 'index.html';
    });

    // --- Event Handlers ---

    // Delete Trip
    $("#delete-trip-btn").on("click", function() {
        if (confirm("Are you sure you want to delete this trip?")) {
            $.ajax({
                url: `/api/trips/${currentTrip.id}`,
                method: 'DELETE',
                success: function() {
                    window.location.href = 'index.html';
                },
                error: function(err) {
                    alert("Error deleting trip: " + err.responseJSON.error);
                }
            });
        }
    });

    // Edit Trip - Open Modal
    $("#edit-trip-btn").on("click", function() {
        $("#edit-destination").val(currentTrip.destination);
        $("#edit-startDate").val(currentTrip.startDate);
        $("#edit-endDate").val(currentTrip.endDate);
        
        // Init Datepickers inside modal if not already
        if (!$("#edit-startDate").hasClass('hasDatepicker')) {
            $("#edit-startDate").datepicker({ dateFormat: "yy-mm-dd" });
            $("#edit-endDate").datepicker({ dateFormat: "yy-mm-dd" });
        }
        
        $("#edit-trip-modal").css("display", "flex").hide().fadeIn();
    });

    // Edit Trip - Close Modal
    $(".close-edit-modal").on("click", function() {
        $("#edit-trip-modal").fadeOut();
    });

    // Edit Trip - Submit
    $("#edit-trip-form").on("submit", function(e) {
        e.preventDefault();
        
        const updatedData = {
            destination: $("#edit-destination").val(),
            startDate: $("#edit-startDate").val(),
            endDate: $("#edit-endDate").val()
        };

        $.ajax({
            url: `/api/trips/${currentTrip.id}`,
            method: 'PUT',
            contentType: 'application/json',
            data: JSON.stringify(updatedData),
            success: function(updatedTrip) {
                currentTrip = updatedTrip;
                renderItinerary();
                $("#edit-trip-modal").fadeOut();
            }
        });
    });

    // Add Activity Modal - Open
    $(document).on("click", ".add-btn-small", function() {
        const date = $(this).data("date");
        $("#modal-day-date").val(date);
        $("#modal-activity-id").val(''); 
        $("#add-activity-form")[0].reset();
        $("#activity-modal h3").text("Add Activity");
        $("#activity-modal").css("display", "flex").hide().fadeIn();
    });

    // Close Modal
    $(".close-modal").on("click", function() {
        $("#activity-modal").fadeOut();
    });

    // Add/Edit Activity Form Submit
    $("#add-activity-form").on("submit", function(e) {
        e.preventDefault();
        const date = $("#modal-day-date").val();
        const actId = $("#modal-activity-id").val();
        
        const dayObj = currentTrip.days.find(d => d.date === date);
        if (!dayObj) return;

        if (actId) {
            // EDIT EXISTING
            const act = dayObj.activities.find(a => a.id === actId);
            if (act) {
                act.title = $("#act-title").val();
                act.time = $("#act-time").val();
                act.location = $("#act-location").val();
                act.notes = $("#act-notes").val();
            }
        } else {
            // CREATE NEW
            const newActivity = {
                id: generateUUID(),
                title: $("#act-title").val(),
                time: $("#act-time").val(),
                location: $("#act-location").val(),
                notes: $("#act-notes").val(),
                order: 999 
            };
            dayObj.activities.push(newActivity);
        }

        saveTrip(); 
        renderItinerary(); 
        $("#activity-modal").fadeOut();
        $("#add-activity-form")[0].reset();
        $("#modal-activity-id").val(''); // Clear ID
    });

    // Delete Activity
    $(document).on("click", ".delete-act-btn", function(e) {
        e.stopPropagation();
        if (!confirm("Delete this activity?")) return;

        const date = $(this).data("date");
        const id = $(this).data("id");

        const dayObj = currentTrip.days.find(d => d.date === date);
        if (dayObj) {
            dayObj.activities = dayObj.activities.filter(a => a.id !== id);
            saveTrip();
            renderItinerary();
        }
    });

    // Edit Activity - Open Modal
    $(document).on("click", ".edit-act-btn", function(e) {
        e.stopPropagation();
        const date = $(this).data("date");
        const id = $(this).data("id");

        const dayObj = currentTrip.days.find(d => d.date === date);
        const act = dayObj.activities.find(a => a.id === id);

        if (act) {
            $("#modal-day-date").val(date);
            $("#modal-activity-id").val(id);
            $("#act-title").val(act.title);
            $("#act-time").val(act.time);
            $("#act-location").val(act.location);
            $("#act-notes").val(act.notes);
            
            $("#activity-modal h3").text("Edit Activity");
            $("#activity-modal").css("display", "flex").hide().fadeIn();
        }
    });

    // PDF Export
    $("#export-pdf-btn").on("click", function() {
        const { jsPDF } = window.jspdf;
        const doc = new jsPDF('l', 'mm', 'a4'); // Landscape
        
        html2canvas(document.querySelector("#itinerary-days"), {
            backgroundColor: "#2d3436", 
            scale: 2
        }).then(canvas => {
            const imgData = canvas.toDataURL('image/png');
            const imgProps = doc.getImageProperties(imgData);
            const pdfWidth = doc.internal.pageSize.getWidth();
            const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
            
            doc.setFontSize(20);
            doc.text(`Itinerary: ${currentTrip.destination}`, 10, 15);
            doc.text(`${currentTrip.startDate} to ${currentTrip.endDate}`, 10, 25);
            
            doc.addImage(imgData, 'PNG', 0, 40, pdfWidth, pdfHeight);
            doc.save(`${currentTrip.destination}_itinerary.pdf`);
        });
    });

    // --- Functions ---

    function renderItinerary() {
        if (!currentTrip) return;

        $("#trip-destination").text(currentTrip.destination);
        $("#trip-dates").text(`${currentTrip.startDate} - ${currentTrip.endDate}`);

        const $container = $("#itinerary-days");
        $container.empty();

        currentTrip.days.forEach(day => {
            // Sort activities by 'order' then time
            day.activities.sort((a, b) => {
                 if (a.order !== undefined && b.order !== undefined) {
                     return a.order - b.order;
                 }
                 return a.time.localeCompare(b.time);
            });

            const $dayCol = $(`
                <div class="day-column" data-date="${day.date}">
                    <div class="day-header">
                        <span class="day-date">${formatDate(day.date)}</span>
                        <button class="add-btn-small" data-date="${day.date}"><i class="fa-solid fa-plus"></i></button>
                    </div>
                    <div class="activities-list">
                        <!-- Activities -->
                    </div>
                </div>
            `);

            const $list = $dayCol.find(".activities-list");
            
            day.activities.forEach(act => {
                const $card = $(`
                    <div class="activity-card" id="${act.id}" data-id="${act.id}">
                        <div style="display:flex; justify-content:space-between; align-items: flex-start;">
                            <div class="activity-time"><i class="fa-regular fa-clock"></i> ${act.time}</div>
                            <div class="activity-actions">
                                <i class="fa-solid fa-pen edit-act-btn" data-id="${act.id}" data-date="${day.date}" style="margin-right:8px; cursor:pointer; color:var(--text-dim);"></i>
                                <i class="fa-solid fa-trash delete-act-btn" data-id="${act.id}" data-date="${day.date}" style="cursor:pointer; color:#ff7675;"></i>
                            </div>
                        </div>
                        <div class="activity-title">${act.title}</div>
                        ${act.location ? `<div class="activity-location"><i class="fa-solid fa-map-pin"></i> ${act.location}</div>` : ''}
                    </div>
                `);
                $list.append($card);
            });

            $container.append($dayCol);
        });

        initDragAndDrop();
    }

    function initDragAndDrop() {
        $(".activities-list").sortable({
            connectWith: ".activities-list",
            placeholder: "ui-sortable-placeholder",
            cursor: "grabbing",
            update: function(event, ui) {
                // Only trigger update on the receiver to avoid double save
                if (this === ui.item.parent()[0]) {
                    updateTripFromDOM();
                }
            }
        }).disableSelection();
    }

    function updateTripFromDOM() {
        // Iterate through DOM to rebuild trip state
        $(".day-column").each(function() {
            const date = $(this).data("date");
            const activities = [];
            
            $(this).find(".activity-card").each(function(index) {
                const actId = $(this).data("id");
               
                // Find original activity data to preserve other fields
                let originalAct = null;
                for (let d of currentTrip.days) {
                     const found = d.activities.find(a => a.id === actId);
                     if (found) {
                         originalAct = found;
                         break;
                     }
                }
                
                if (originalAct) {
                    activities.push({
                        ...originalAct,
                        order: index
                    });
                }
            });

            // Update day in currentTrip
            const dayIndex = currentTrip.days.findIndex(d => d.date === date);
            if (dayIndex > -1) {
                currentTrip.days[dayIndex].activities = activities;
            }
        });

        saveTrip();
    }

    function saveTrip() {
        $.ajax({
            url: `/api/trips/${currentTrip.id}`,
            method: 'PUT',
            contentType: 'application/json',
            data: JSON.stringify(currentTrip),
            success: function(updated) {
                console.log("Trip saved");
            }
        });
    }

    function generateUUID() {
        return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
            var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
            return v.toString(16);
        });
    }

    function formatDate(dateStr) {
        const options = { weekday: 'short', month: 'short', day: 'numeric' };
        const date = new Date(dateStr);
        return date.toLocaleDateString('en-US', options);
    }
});
