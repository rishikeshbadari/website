(function() {
    var images = [
        '/projects/QuizBowl/2.PNG',
        '/projects/QuizBowl/3.PNG',
        '/projects/QuizBowl/4.PNG'
    ];
    images.forEach(function(path) {
        var image = new Image();
        image.decoding = 'async';
        image.src = window.galleryImageUrl ? window.galleryImageUrl(path) : path;
    });
})();
