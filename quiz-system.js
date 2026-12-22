const QUESTIONS = [
  {category:"Science",difficulty:"Easy",question:"What planet is known as the Red Planet?",answer:"Mars",accepted:["mars"]},
  {category:"Science",difficulty:"Medium",question:"What is the chemical symbol for gold?",answer:"Au",accepted:["au","gold symbol"]},
  {category:"Science",difficulty:"Hard",question:"What is the SI unit of electric capacitance?",answer:"Farad",accepted:["farad","farads"]},
  {category:"General Knowledge",difficulty:"Easy",question:"How many sides does a hexagon have?",answer:"6",accepted:["six"]},
  {category:"General Knowledge",difficulty:"Medium",question:"Which is the largest ocean on Earth?",answer:"Pacific Ocean",accepted:["pacific","pacific ocean"]},
  {category:"General Knowledge",difficulty:"Hard",question:"What is the only even prime number?",answer:"2",accepted:["two"]},
  {category:"Technology",difficulty:"Easy",question:"What does CPU stand for?",answer:"Central Processing Unit",accepted:["central processing unit"]},
  {category:"Technology",difficulty:"Medium",question:"Which language is primarily used to style web pages?",answer:"CSS",accepted:["css","cascading style sheets"]},
  {category:"Technology",difficulty:"Hard",question:"What does SQL stand for?",answer:"Structured Query Language",accepted:["structured query language"]},
  {category:"Geography",difficulty:"Easy",question:"What is the capital of Japan?",answer:"Tokyo",accepted:["tokyo"]},
  {category:"Geography",difficulty:"Medium",question:"Which country has the city of Marrakech?",answer:"Morocco",accepted:["morocco"]},
  {category:"Geography",difficulty:"Hard",question:"What is the smallest independent country by area?",answer:"Vatican City",accepted:["vatican city","vatican"]},
  {category:"Logic",difficulty:"Easy",question:"What comes next: 2, 4, 6, 8, ...?",answer:"10",accepted:["ten"]},
  {category:"Logic",difficulty:"Medium",question:"If you overtake the person in second place in a race, what place are you in?",answer:"Second",accepted:["2nd","second place"]},
  {category:"Logic",difficulty:"Hard",question:"A farmer has 17 sheep. All but 9 run away. How many remain?",answer:"9",accepted:["nine"]},
  {category:"Entertainment",difficulty:"Easy",question:"Which superhero is also known as the Dark Knight?",answer:"Batman",accepted:["batman"]},
  {category:"Entertainment",difficulty:"Medium",question:"What is the name of the fictional school in the Harry Potter series?",answer:"Hogwarts",accepted:["hogwarts","hogwarts school"]},
  {category:"Entertainment",difficulty:"Hard",question:"Who wrote the novel '1984'?",answer:"George Orwell",accepted:["george orwell","orwell"]},
  {category:"Science",difficulty:"Easy",question:"What gas do plants absorb from the atmosphere?",answer:"Carbon dioxide",accepted:["carbon dioxide","co2"]},
  {category:"Science",difficulty:"Medium",question:"What is the hardest naturally occurring substance?",answer:"Diamond",accepted:["diamond"]},
  {category:"Science",difficulty:"Hard",question:"Which subatomic particle has a negative electric charge?",answer:"Electron",accepted:["electron","electrons"]},
  {category:"General Knowledge",difficulty:"Easy",question:"How many days are there in a leap year?",answer:"366",accepted:["three hundred sixty six","three hundred and sixty six"]},
  {category:"General Knowledge",difficulty:"Medium",question:"Which instrument measures atmospheric pressure?",answer:"Barometer",accepted:["barometer"]},
  {category:"General Knowledge",difficulty:"Hard",question:"What is the name of the longest side of a right-angled triangle?",answer:"Hypotenuse",accepted:["hypotenuse"]},
  {category:"Technology",difficulty:"Easy",question:"What does URL stand for?",answer:"Uniform Resource Locator",accepted:["uniform resource locator"]},
  {category:"Technology",difficulty:"Medium",question:"What does HTTP stand for?",answer:"Hypertext Transfer Protocol",accepted:["hypertext transfer protocol"]},
  {category:"Geography",difficulty:"Easy",question:"On which continent is Egypt?",answer:"Africa",accepted:["africa"]},
  {category:"Geography",difficulty:"Medium",question:"What is the world's highest mountain above sea level?",answer:"Mount Everest",accepted:["everest","mount everest"]},
  {category:"Logic",difficulty:"Medium",question:"How many months have 28 days?",answer:"12",accepted:["twelve","all"]},
  {category:"Entertainment",difficulty:"Easy",question:"What is the name of Mickey Mouse's dog?",answer:"Pluto",accepted:["pluto"]},

  {category:"History",difficulty:"Easy",question:"Which ancient civilization built the pyramids at Giza?",answer:"Ancient Egyptians",accepted:["egyptians","ancient egypt"]},
  {category:"History",difficulty:"Medium",question:"In which year did the Berlin Wall fall?",answer:"1989",accepted:["nineteen eighty nine"]},
  {category:"History",difficulty:"Hard",question:"Which 1648 peace settlement ended the Thirty Years' War?",answer:"Peace of Westphalia",accepted:["westphalia","peace of westphalia"]},
  {category:"Mathematics",difficulty:"Easy",question:"What is 9 multiplied by 7?",answer:"63",accepted:["sixty three"]},
  {category:"Mathematics",difficulty:"Medium",question:"What is the square root of 144?",answer:"12",accepted:["twelve"]},
  {category:"Mathematics",difficulty:"Hard",question:"What is the sum of the interior angles of a hexagon, in degrees?",answer:"720",accepted:["720 degrees","seven hundred twenty","seven hundred and twenty"]},
  {category:"Biology",difficulty:"Easy",question:"Which organ pumps blood around the human body?",answer:"Heart",accepted:["the heart"]},
  {category:"Biology",difficulty:"Medium",question:"What is the process by which a cell divides into two identical daughter cells?",answer:"Mitosis",accepted:["mitosis"]},
  {category:"Biology",difficulty:"Hard",question:"What is the name of the molecule that carries genetic instructions in most living organisms?",answer:"DNA",accepted:["dna","deoxyribonucleic acid"]},
  {category:"Space",difficulty:"Easy",question:"Which star is at the center of our solar system?",answer:"The Sun",accepted:["sun"]},
  {category:"Space",difficulty:"Medium",question:"Which planet has the most prominent ring system?",answer:"Saturn",accepted:["saturn"]},
  {category:"Space",difficulty:"Hard",question:"What is the boundary around a black hole beyond which nothing can escape called?",answer:"Event horizon",accepted:["the event horizon"]},
  {category:"Literature",difficulty:"Easy",question:"Who wrote 'Romeo and Juliet'?",answer:"William Shakespeare",accepted:["shakespeare","william shakespeare"]},
  {category:"Literature",difficulty:"Medium",question:"Which novel begins with the line 'Call me Ishmael'?",answer:"Moby-Dick",accepted:["moby dick","moby-dick"]},
  {category:"Literature",difficulty:"Hard",question:"Who wrote the epic poem 'The Divine Comedy'?",answer:"Dante Alighieri",accepted:["dante","dante alighieri"]},
  {category:"Sports",difficulty:"Easy",question:"How many players from one team are on the field in a standard soccer match?",answer:"11",accepted:["eleven"]},
  {category:"Sports",difficulty:"Medium",question:"In tennis, what word means a score of zero?",answer:"Love",accepted:["love"]},
  {category:"Sports",difficulty:"Hard",question:"Which country won the first men's FIFA World Cup in 1930?",answer:"Uruguay",accepted:["uruguay"]},
  {category:"India",difficulty:"Easy",question:"What is the capital of India?",answer:"New Delhi",accepted:["new delhi","delhi"]},
  {category:"India",difficulty:"Medium",question:"Which Indian space mission made a successful soft landing near the Moon's south polar region in 2023?",answer:"Chandrayaan-3",accepted:["chandrayaan 3","chandrayaan-3"]},
  {category:"India",difficulty:"Hard",question:"Who was the first woman to become Prime Minister of India?",answer:"Indira Gandhi",accepted:["indira gandhi"]},
  {category:"Nature",difficulty:"Easy",question:"What is the largest land animal alive today?",answer:"African elephant",accepted:["elephant","african elephant"]},
  {category:"Nature",difficulty:"Medium",question:"What is the term for animals that are most active at dawn and dusk?",answer:"Crepuscular",accepted:["crepuscular"]},
  {category:"Nature",difficulty:"Hard",question:"What is the deepest known point in Earth's oceans called?",answer:"Challenger Deep",accepted:["challenger deep"]},
  {category:"Art",difficulty:"Easy",question:"Who painted the Mona Lisa?",answer:"Leonardo da Vinci",accepted:["leonardo","leonardo da vinci","da vinci"]},
  {category:"Art",difficulty:"Medium",question:"Which art movement is Claude Monet most associated with?",answer:"Impressionism",accepted:["impressionism"]},
  {category:"Art",difficulty:"Hard",question:"Which Spanish artist painted 'Guernica'?",answer:"Pablo Picasso",accepted:["picasso","pablo picasso"]},
  {category:"Chemistry",difficulty:"Easy",question:"What is the chemical formula for water?",answer:"H2O",accepted:["h2o"]},
  {category:"Chemistry",difficulty:"Medium",question:"What is the pH of a neutral solution at 25 degrees Celsius?",answer:"7",accepted:["seven"]},
  {category:"Chemistry",difficulty:"Hard",question:"What is the name of the process in which a solid changes directly into a gas?",answer:"Sublimation",accepted:["sublimation"]},
  {category:"Physics",difficulty:"Easy",question:"What force pulls objects toward the Earth?",answer:"Gravity",accepted:["gravity"]},
  {category:"Physics",difficulty:"Medium",question:"What is the approximate speed of light in a vacuum in kilometres per second?",answer:"300000",accepted:["300,000","three hundred thousand","about 300000"]},
  {category:"Physics",difficulty:"Hard",question:"What is the SI unit of magnetic flux?",answer:"Weber",accepted:["weber","webers"]},
  {category:"World Geography",difficulty:"Easy",question:"Which ocean lies between Africa and Australia?",answer:"Indian Ocean",accepted:["indian","indian ocean"]},
  {category:"World Geography",difficulty:"Medium",question:"What is the capital city of Canada?",answer:"Ottawa",accepted:["ottawa"]},
  {category:"World Geography",difficulty:"Hard",question:"Which sovereign country is completely surrounded by South Africa?",answer:"Lesotho",accepted:["lesotho"]},
  {category:"Food",difficulty:"Easy",question:"Which fruit is traditionally used to make raisins?",answer:"Grapes",accepted:["grape","grapes"]},
  {category:"Food",difficulty:"Medium",question:"What is the main ingredient in traditional hummus?",answer:"Chickpeas",accepted:["chickpea","chickpeas","garbanzo beans"]},
  {category:"Food",difficulty:"Hard",question:"Which Japanese word describes the savoury fifth basic taste?",answer:"Umami",accepted:["umami"]},
  {category:"Animals",difficulty:"Easy",question:"What is a baby frog called?",answer:"Tadpole",accepted:["tadpole"]},
  {category:"Animals",difficulty:"Medium",question:"What is the only group of mammals capable of true sustained flight?",answer:"Bats",accepted:["bat","bats"]},
  {category:"Animals",difficulty:"Hard",question:"What is the largest living species of lizard?",answer:"Komodo dragon",accepted:["komodo dragon"]},
  {category:"Computing",difficulty:"Easy",question:"What does RAM stand for?",answer:"Random Access Memory",accepted:["random access memory"]},
  {category:"Computing",difficulty:"Medium",question:"Which data structure follows the last-in, first-out principle?",answer:"Stack",accepted:["a stack"]},
  {category:"Computing",difficulty:"Hard",question:"What is the time complexity of binary search on a sorted array?",answer:"O(log n)",accepted:["log n","o of log n","logarithmic time"]},
  {category:"Mythology",difficulty:"Easy",question:"In Greek mythology, who is the king of the gods?",answer:"Zeus",accepted:["zeus"]},
  {category:"Mythology",difficulty:"Medium",question:"What is the name of the Norse god of thunder?",answer:"Thor",accepted:["thor"]},
  {category:"Mythology",difficulty:"Hard",question:"In Egyptian mythology, who is the god associated with the afterlife and resurrection?",answer:"Osiris",accepted:["osiris"]},
  {category:"Language",difficulty:"Easy",question:"How many letters are in the English alphabet?",answer:"26",accepted:["twenty six","twenty-six"]},
  {category:"Language",difficulty:"Medium",question:"What is the term for a word that has the opposite meaning of another word?",answer:"Antonym",accepted:["antonym"]},
  {category:"Language",difficulty:"Hard",question:"What is the study of the origin and history of words called?",answer:"Etymology",accepted:["etymology"]},
  {category:"Inventions",difficulty:"Easy",question:"Who is commonly credited with inventing the practical telephone?",answer:"Alexander Graham Bell",accepted:["alexander graham bell","graham bell"]},
  {category:"Inventions",difficulty:"Medium",question:"Which invention is Johannes Gutenberg famous for developing in Europe?",answer:"The printing press",accepted:["printing press"]},
  {category:"Inventions",difficulty:"Hard",question:"Who developed the World Wide Web while working at CERN?",answer:"Tim Berners-Lee",accepted:["tim berners lee","tim berners-lee"]},
  {category:"Environment",difficulty:"Easy",question:"What gas do humans need to breathe to survive?",answer:"Oxygen",accepted:["oxygen","o2"]},
  {category:"Environment",difficulty:"Medium",question:"What is the name for the variety of life found on Earth?",answer:"Biodiversity",accepted:["biodiversity"]},
  {category:"Environment",difficulty:"Hard",question:"What is the name of the international treaty designed to protect the ozone layer?",answer:"Montreal Protocol",accepted:["montreal protocol"]},
  {category:"Astronomy",difficulty:"Easy",question:"What natural satellite orbits Earth?",answer:"The Moon",accepted:["moon"]},
  {category:"Astronomy",difficulty:"Medium",question:"What type of galaxy is the Milky Way?",answer:"Barred spiral galaxy",accepted:["barred spiral","spiral galaxy"]},
  {category:"Astronomy",difficulty:"Hard",question:"What is the name of the nearest star system to our Solar System?",answer:"Alpha Centauri",accepted:["alpha centauri"]},
  {category:"Civics",difficulty:"Easy",question:"How many colours are there in the Indian national flag?",answer:"Three",accepted:["3","three"]},
  {category:"Civics",difficulty:"Medium",question:"What is the lower house of India's Parliament called?",answer:"Lok Sabha",accepted:["lok sabha"]},
  {category:"Civics",difficulty:"Hard",question:"Which part of the Indian Constitution contains the Fundamental Rights?",answer:"Part III",accepted:["part 3","part iii"]},
  {category:"Science",difficulty:"Easy",question:"What is the chemical symbol for sodium?",answer:"Na",accepted:[]},
  {category:"Science",difficulty:"Medium",question:"Which vitamin is produced in skin after sunlight exposure?",answer:"Vitamin D",accepted:[]},
  {category:"Science",difficulty:"Hard",question:"What scale measures mineral hardness?",answer:"Mohs scale",accepted:[]},
  {category:"Science",difficulty:"Easy",question:"Which part of an atom contains protons and neutrons?",answer:"Nucleus",accepted:[]},
  {category:"Science",difficulty:"Medium",question:"What is the study of fungi called?",answer:"Mycology",accepted:[]},
  {category:"Science",difficulty:"Hard",question:"Which element has atomic number 6?",answer:"Carbon",accepted:[]},
  {category:"Science",difficulty:"Easy",question:"What is the common name for sodium chloride?",answer:"Salt",accepted:[]},
  {category:"Mathematics",difficulty:"Medium",question:"What is 15 percent of 200?",answer:"30",accepted:[]},
  {category:"Mathematics",difficulty:"Hard",question:"What is pi rounded to two decimal places?",answer:"3.14",accepted:[]},
  {category:"Mathematics",difficulty:"Easy",question:"What is the smallest prime greater than 20?",answer:"23",accepted:[]},
  {category:"Mathematics",difficulty:"Medium",question:"How many degrees are in a straight angle?",answer:"180",accepted:[]},
  {category:"Mathematics",difficulty:"Hard",question:"What is the perimeter of a square with side 5?",answer:"20",accepted:[]},
  {category:"Mathematics",difficulty:"Easy",question:"What is the median of 3, 7, and 11?",answer:"7",accepted:[]},
  {category:"Mathematics",difficulty:"Medium",question:"What is the next prime after 13?",answer:"17",accepted:[]},
  {category:"Biology",difficulty:"Hard",question:"What is the largest organ of the human body?",answer:"Skin",accepted:[]},
  {category:"Biology",difficulty:"Easy",question:"Which blood cells help fight infections?",answer:"White blood cells",accepted:[]},
  {category:"Biology",difficulty:"Medium",question:"What is the green pigment in plants?",answer:"Chlorophyll",accepted:[]},
  {category:"Biology",difficulty:"Hard",question:"How many chambers does a human heart have?",answer:"4",accepted:[]},
  {category:"Biology",difficulty:"Easy",question:"Which organ produces insulin?",answer:"Pancreas",accepted:[]},
  {category:"Biology",difficulty:"Medium",question:"What is the basic structural unit of life?",answer:"Cell",accepted:[]},
  {category:"Biology",difficulty:"Hard",question:"Which blood type is the universal red-cell donor?",answer:"O negative",accepted:[]},
  {category:"Chemistry",difficulty:"Easy",question:"What is the chemical symbol for iron?",answer:"Fe",accepted:[]},
  {category:"Chemistry",difficulty:"Medium",question:"Which gas is released when acid reacts with carbonate?",answer:"Carbon dioxide",accepted:[]},
  {category:"Chemistry",difficulty:"Hard",question:"What is the most abundant gas in Earth's atmosphere?",answer:"Nitrogen",accepted:[]},
  {category:"Chemistry",difficulty:"Easy",question:"What is the chemical symbol for potassium?",answer:"K",accepted:[]},
  {category:"Chemistry",difficulty:"Medium",question:"A substance with pH below 7 is described as what?",answer:"Acidic",accepted:[]},
  {category:"Chemistry",difficulty:"Hard",question:"What is the chemical formula of methane?",answer:"CH4",accepted:[]},
  {category:"Chemistry",difficulty:"Easy",question:"Which metal is liquid at room temperature?",answer:"Mercury",accepted:[]},
  {category:"Physics",difficulty:"Medium",question:"What is the SI unit of force?",answer:"Newton",accepted:[]},
  {category:"Physics",difficulty:"Hard",question:"What is the SI unit of power?",answer:"Watt",accepted:[]},
  {category:"Physics",difficulty:"Easy",question:"Which law says every action has an equal opposite reaction?",answer:"Newton's third law",accepted:[]},
  {category:"Physics",difficulty:"Medium",question:"What energy is stored in a stretched spring?",answer:"Elastic potential energy",accepted:[]},
  {category:"Physics",difficulty:"Hard",question:"What is the SI unit of frequency?",answer:"Hertz",accepted:[]},
  {category:"Physics",difficulty:"Easy",question:"Which phenomenon makes a straw look bent in water?",answer:"Refraction",accepted:[]},
  {category:"Physics",difficulty:"Medium",question:"What is Earth's approximate gravitational acceleration in m/s squared?",answer:"9.8",accepted:[]},
  {category:"Astronomy",difficulty:"Hard",question:"Which planet is closest to the Sun?",answer:"Mercury",accepted:[]},
  {category:"Astronomy",difficulty:"Easy",question:"Which planet has the Great Red Spot?",answer:"Jupiter",accepted:[]},
  {category:"Astronomy",difficulty:"Medium",question:"What is the nearest major galaxy to the Milky Way?",answer:"Andromeda Galaxy",accepted:[]},
  {category:"Astronomy",difficulty:"Hard",question:"What is a streak of light from a space rock called?",answer:"Meteor",accepted:[]},
  {category:"Astronomy",difficulty:"Easy",question:"What was the first artificial satellite?",answer:"Sputnik 1",accepted:[]},
  {category:"Astronomy",difficulty:"Medium",question:"Which planet rotates on its side?",answer:"Uranus",accepted:[]},
  {category:"Astronomy",difficulty:"Hard",question:"What is a star's sudden brightening called?",answer:"Nova",accepted:[]},
  {category:"Geography",difficulty:"Easy",question:"What is the capital of Australia?",answer:"Canberra",accepted:[]},
  {category:"Geography",difficulty:"Medium",question:"Which river flows through Paris?",answer:"Seine",accepted:[]},
  {category:"Geography",difficulty:"Hard",question:"What is the largest hot desert?",answer:"Sahara Desert",accepted:[]},
  {category:"Geography",difficulty:"Easy",question:"Which country is home to Petra?",answer:"Jordan",accepted:[]},
  {category:"Geography",difficulty:"Medium",question:"What is the capital of South Korea?",answer:"Seoul",accepted:[]},
  {category:"Geography",difficulty:"Hard",question:"Which strait separates Spain and Morocco?",answer:"Strait of Gibraltar",accepted:[]},
  {category:"Geography",difficulty:"Easy",question:"What is the largest island excluding continents?",answer:"Greenland",accepted:[]},
  {category:"World History",difficulty:"Medium",question:"Which ancient city was buried by Vesuvius in AD 79?",answer:"Pompeii",accepted:[]},
  {category:"World History",difficulty:"Hard",question:"Who was the first Roman emperor?",answer:"Augustus",accepted:[]},
  {category:"World History",difficulty:"Easy",question:"Which ship carried Pilgrims to North America in 1620?",answer:"Mayflower",accepted:[]},
  {category:"World History",difficulty:"Medium",question:"Which empire was ruled by Suleiman the Magnificent?",answer:"Ottoman Empire",accepted:[]},
  {category:"World History",difficulty:"Hard",question:"In which country did the Renaissance begin?",answer:"Italy",accepted:[]},
  {category:"World History",difficulty:"Easy",question:"Who was Britain's prime minister for much of World War II?",answer:"Winston Churchill",accepted:[]},
  {category:"World History",difficulty:"Medium",question:"Which 1215 document limited the English king's power?",answer:"Magna Carta",accepted:[]},
  {category:"Indian History",difficulty:"Hard",question:"Who founded the Maurya Empire?",answer:"Chandragupta Maurya",accepted:[]},
  {category:"Indian History",difficulty:"Easy",question:"Who was the first Mughal emperor in India?",answer:"Babur",accepted:[]},
  {category:"Indian History",difficulty:"Medium",question:"Which movement did Gandhi launch in 1942?",answer:"Quit India Movement",accepted:[]},
  {category:"Indian History",difficulty:"Hard",question:"Who is known as the Iron Man of India?",answer:"Sardar Vallabhbhai Patel",accepted:[]},
  {category:"Indian History",difficulty:"Easy",question:"Which emperor issued inscriptions on pillars across India?",answer:"Ashoka",accepted:[]},
  {category:"Indian History",difficulty:"Medium",question:"Who helped found the Indian National Congress in 1885?",answer:"A. O. Hume",accepted:[]},
  {category:"Indian History",difficulty:"Hard",question:"Who wrote Vande Mataram?",answer:"Bankim Chandra Chatterjee",accepted:[]},
  {category:"Indian Geography",difficulty:"Easy",question:"Which river is the longest flowing entirely within India?",answer:"Godavari",accepted:[]},
  {category:"Indian Geography",difficulty:"Medium",question:"What is the highest mountain peak located entirely within India?",answer:"Nanda Devi",accepted:[]},
  {category:"Indian Geography",difficulty:"Hard",question:"Which Indian state has the longest coastline?",answer:"Gujarat",accepted:[]},
  {category:"Indian Geography",difficulty:"Easy",question:"What is the southernmost point of mainland India?",answer:"Kanyakumari",accepted:[]},
  {category:"Indian Geography",difficulty:"Medium",question:"Which plateau covers much of southern India?",answer:"Deccan Plateau",accepted:[]},
  {category:"Indian Geography",difficulty:"Hard",question:"Which state is called the Land of Five Rivers?",answer:"Punjab",accepted:[]},
  {category:"Indian Geography",difficulty:"Easy",question:"Which is India's largest state by area?",answer:"Rajasthan",accepted:[]},
  {category:"Indian Civics",difficulty:"Medium",question:"How many houses does India's Parliament have?",answer:"Two",accepted:[]},
  {category:"Indian Civics",difficulty:"Hard",question:"Who is the constitutional head of the Indian Union?",answer:"President",accepted:[]},
  {category:"Indian Civics",difficulty:"Easy",question:"What is the minimum voting age in India?",answer:"18",accepted:[]},
  {category:"Indian Civics",difficulty:"Medium",question:"Which body conducts Indian parliamentary elections?",answer:"Election Commission of India",accepted:[]},
  {category:"Indian Civics",difficulty:"Hard",question:"Who presides over the Lok Sabha?",answer:"Speaker",accepted:[]},
  {category:"Indian Civics",difficulty:"Easy",question:"How many schedules did the Constitution originally contain?",answer:"8",accepted:[]},
  {category:"Indian Civics",difficulty:"Medium",question:"Which article abolishes untouchability?",answer:"Article 17",accepted:[]},
  {category:"Literature",difficulty:"Hard",question:"Who wrote Pride and Prejudice?",answer:"Jane Austen",accepted:[]},
  {category:"Literature",difficulty:"Easy",question:"Who created Sherlock Holmes?",answer:"Arthur Conan Doyle",accepted:[]},
  {category:"Literature",difficulty:"Medium",question:"Which poet wrote The Raven?",answer:"Edgar Allan Poe",accepted:[]},
  {category:"Literature",difficulty:"Hard",question:"Who wrote Waiting for Godot?",answer:"Samuel Beckett",accepted:[]},
  {category:"Literature",difficulty:"Easy",question:"Which novel features Atticus Finch?",answer:"To Kill a Mockingbird",accepted:[]},
  {category:"Literature",difficulty:"Medium",question:"Who wrote One Hundred Years of Solitude?",answer:"Gabriel Garcia Marquez",accepted:[]},
  {category:"Literature",difficulty:"Hard",question:"What is the hobbit ring-bearer's name in The Lord of the Rings?",answer:"Frodo Baggins",accepted:[]},
  {category:"Language",difficulty:"Easy",question:"What is a word formed from initial letters, such as NASA, called?",answer:"Acronym",accepted:[]},
  {category:"Language",difficulty:"Medium",question:"What is a common plural of cactus?",answer:"Cacti",accepted:[]},
  {category:"Language",difficulty:"Hard",question:"Which punctuation mark can show possession?",answer:"Apostrophe",accepted:[]},
  {category:"Language",difficulty:"Easy",question:"What is a sound-imitating word such as buzz called?",answer:"Onomatopoeia",accepted:[]},
  {category:"Language",difficulty:"Medium",question:"What is the comparative form of good?",answer:"Better",accepted:[]},
  {category:"Language",difficulty:"Hard",question:"Which language has the most native speakers?",answer:"Mandarin Chinese",accepted:[]},
  {category:"Language",difficulty:"Easy",question:"What are words that sound alike but have different meanings called?",answer:"Homophones",accepted:[]},
  {category:"Technology",difficulty:"Medium",question:"What does GPU stand for?",answer:"Graphics Processing Unit",accepted:[]},
  {category:"Technology",difficulty:"Hard",question:"Which company developed Windows?",answer:"Microsoft",accepted:[]},
  {category:"Technology",difficulty:"Easy",question:"What does HTML stand for?",answer:"HyperText Markup Language",accepted:[]},
  {category:"Technology",difficulty:"Medium",question:"What does URL identify on the web?",answer:"Web address",accepted:[]},
  {category:"Technology",difficulty:"Hard",question:"Which number system uses only 0 and 1?",answer:"Binary",accepted:[]},
  {category:"Technology",difficulty:"Easy",question:"Who created the Linux kernel?",answer:"Linus Torvalds",accepted:[]},
  {category:"Technology",difficulty:"Medium",question:"What does API stand for?",answer:"Application Programming Interface",accepted:[]},
  {category:"Computing",difficulty:"Hard",question:"Which sorting algorithm repeatedly selects the smallest remaining element?",answer:"Selection sort",accepted:[]},
  {category:"Computing",difficulty:"Easy",question:"What does DNS stand for?",answer:"Domain Name System",accepted:[]},
  {category:"Computing",difficulty:"Medium",question:"Which protocol is commonly used to securely access websites?",answer:"HTTPS",accepted:[]},
  {category:"Computing",difficulty:"Hard",question:"What error occurs when a program divides by zero?",answer:"Division by zero",accepted:[]},
  {category:"Computing",difficulty:"Easy",question:"In object-oriented programming, what is a blueprint for objects called?",answer:"Class",accepted:[]},
  {category:"Computing",difficulty:"Medium",question:"What does JSON stand for?",answer:"JavaScript Object Notation",accepted:[]},
  {category:"Computing",difficulty:"Hard",question:"Which data structure follows first-in, first-out order?",answer:"Queue",accepted:[]},
  {category:"Sports",difficulty:"Easy",question:"How many rings are on the Olympic symbol?",answer:"Five",accepted:[]},
  {category:"Sports",difficulty:"Medium",question:"Which sport uses a shuttlecock?",answer:"Badminton",accepted:[]},
  {category:"Sports",difficulty:"Hard",question:"How long is a marathon in kilometres?",answer:"42.195",accepted:[]},
  {category:"Sports",difficulty:"Easy",question:"In which sport is a slam dunk performed?",answer:"Basketball",accepted:[]},
  {category:"Sports",difficulty:"Medium",question:"Which country hosted the first modern Olympics in 1896?",answer:"Greece",accepted:[]},
  {category:"Sports",difficulty:"Hard",question:"What is the maximum score with one dart?",answer:"60",accepted:[]},
  {category:"Sports",difficulty:"Easy",question:"How many legal deliveries are in a cricket over?",answer:"Six",accepted:[]},
  {category:"Football",difficulty:"Medium",question:"How many points is an American football touchdown worth before the extra point?",answer:"Six",accepted:[]},
  {category:"Football",difficulty:"Hard",question:"Which country won the 2010 FIFA World Cup?",answer:"Spain",accepted:[]},
  {category:"Football",difficulty:"Easy",question:"What is three goals by one player in a match called?",answer:"Hat-trick",accepted:[]},
  {category:"Football",difficulty:"Medium",question:"Which body governs international association football?",answer:"FIFA",accepted:[]},
  {category:"Football",difficulty:"Hard",question:"How many minutes are in normal soccer regulation time?",answer:"90",accepted:[]},
  {category:"Football",difficulty:"Easy",question:"Flamengo is a football club from which country?",answer:"Brazil",accepted:[]},
  {category:"Football",difficulty:"Medium",question:"Which card means a player is sent off in soccer?",answer:"Red",accepted:[]},
  {category:"Art",difficulty:"Hard",question:"Which Dutch painter created The Starry Night?",answer:"Vincent van Gogh",accepted:[]},
  {category:"Art",difficulty:"Easy",question:"What is the art of beautiful handwriting called?",answer:"Calligraphy",accepted:[]},
  {category:"Art",difficulty:"Medium",question:"Who sculpted David in Florence?",answer:"Michelangelo",accepted:[]},
  {category:"Art",difficulty:"Hard",question:"Which art technique uses small dots of colour?",answer:"Pointillism",accepted:[]},
  {category:"Art",difficulty:"Easy",question:"Which Mexican artist painted The Two Fridas?",answer:"Frida Kahlo",accepted:[]},
  {category:"Art",difficulty:"Medium",question:"What is the Japanese art of paper folding called?",answer:"Origami",accepted:[]},
  {category:"Art",difficulty:"Hard",question:"Which architectural style features pointed arches?",answer:"Gothic",accepted:[]},
  {category:"Music",difficulty:"Easy",question:"How many keys are on a standard full-size piano?",answer:"88",accepted:[]},
  {category:"Music",difficulty:"Medium",question:"How many strings does a common guitar have?",answer:"Six",accepted:[]},
  {category:"Music",difficulty:"Hard",question:"Who composed The Four Seasons?",answer:"Antonio Vivaldi",accepted:[]},
  {category:"Music",difficulty:"Easy",question:"What is a group of three musicians called?",answer:"Trio",accepted:[]},
  {category:"Music",difficulty:"Medium",question:"Which clef is commonly used for higher-pitched notes?",answer:"Treble clef",accepted:[]},
  {category:"Music",difficulty:"Hard",question:"Which Jamaican genre is associated with Bob Marley?",answer:"Reggae",accepted:[]},
  {category:"Music",difficulty:"Easy",question:"What is the speed of a piece of music called?",answer:"Tempo",accepted:[]},
  {category:"Film",difficulty:"Medium",question:"Who directed Jaws?",answer:"Steven Spielberg",accepted:[]},
  {category:"Film",difficulty:"Hard",question:"What is the kingdom in Disney's Frozen called?",answer:"Arendelle",accepted:[]},
  {category:"Film",difficulty:"Easy",question:"Which film won the first Academy Award for Best Animated Feature?",answer:"Shrek",accepted:[]},
  {category:"Film",difficulty:"Medium",question:"Who played Jack in Titanic (1997)?",answer:"Leonardo DiCaprio",accepted:[]},
  {category:"Film",difficulty:"Hard",question:"What is the toy cowboy in Toy Story called?",answer:"Woody",accepted:[]},
  {category:"Film",difficulty:"Easy",question:"Which film series features Ethan Hunt?",answer:"Mission Impossible",accepted:[]},
  {category:"Film",difficulty:"Medium",question:"Who directed Spirited Away?",answer:"Hayao Miyazaki",accepted:[]},
  {category:"Mythology",difficulty:"Hard",question:"Who is the Greek goddess of wisdom?",answer:"Athena",accepted:[]},
  {category:"Mythology",difficulty:"Easy",question:"What is the winged horse in Greek mythology called?",answer:"Pegasus",accepted:[]},
  {category:"Mythology",difficulty:"Medium",question:"What is the Norse world tree called?",answer:"Yggdrasil",accepted:[]},
  {category:"Mythology",difficulty:"Hard",question:"Who is the Roman equivalent of Ares?",answer:"Mars",accepted:[]},
  {category:"Mythology",difficulty:"Easy",question:"Which hero completed the twelve labours?",answer:"Heracles",accepted:[]},
  {category:"Mythology",difficulty:"Medium",question:"Which Hindu god is known as remover of obstacles?",answer:"Ganesha",accepted:[]},
  {category:"Mythology",difficulty:"Hard",question:"What Greek underworld river is associated with forgetfulness?",answer:"Lethe",accepted:[]},
  {category:"Animals",difficulty:"Easy",question:"What is the fastest land animal?",answer:"Cheetah",accepted:[]},
  {category:"Animals",difficulty:"Medium",question:"What is a group of lions called?",answer:"Pride",accepted:[]},
  {category:"Animals",difficulty:"Hard",question:"Which egg-laying mammal has a duck-like bill?",answer:"Platypus",accepted:[]},
  {category:"Animals",difficulty:"Easy",question:"How many legs does a spider have?",answer:"Eight",accepted:[]},
  {category:"Animals",difficulty:"Medium",question:"Which bird can mimic human speech?",answer:"Parrot",accepted:[]},
  {category:"Animals",difficulty:"Hard",question:"What is the largest species of shark?",answer:"Whale shark",accepted:[]},
  {category:"Animals",difficulty:"Easy",question:"Which animal can change its skin colour for camouflage?",answer:"Chameleon",accepted:[]},
  {category:"Nature",difficulty:"Medium",question:"What is molten rock beneath Earth's surface called?",answer:"Magma",accepted:[]},
  {category:"Nature",difficulty:"Hard",question:"What is liquid water changing into vapour called?",answer:"Evaporation",accepted:[]},
  {category:"Nature",difficulty:"Easy",question:"Which atmospheric layer contains most weather?",answer:"Troposphere",accepted:[]},
  {category:"Nature",difficulty:"Medium",question:"What is seasonal animal movement between regions called?",answer:"Migration",accepted:[]},
  {category:"Nature",difficulty:"Hard",question:"Which biome has permafrost and treeless plains?",answer:"Tundra",accepted:[]},
  {category:"Nature",difficulty:"Easy",question:"What boundary forms where tectonic plates move apart?",answer:"Divergent boundary",accepted:[]},
  {category:"Nature",difficulty:"Medium",question:"What rock forms when magma or lava cools?",answer:"Igneous rock",accepted:[]},
  {category:"Environment",difficulty:"Hard",question:"On what date is World Environment Day observed?",answer:"5 June",accepted:[]},
  {category:"Environment",difficulty:"Easy",question:"Which renewable energy source uses moving air?",answer:"Wind energy",accepted:[]},
  {category:"Environment",difficulty:"Medium",question:"What is the long-term rise in Earth's average temperature called?",answer:"Global warming",accepted:[]},
  {category:"Environment",difficulty:"Hard",question:"Which gas is a major contributor to human-caused warming?",answer:"Carbon dioxide",accepted:[]},
  {category:"Environment",difficulty:"Easy",question:"What does the R in reduce, reuse, recycle stand for?",answer:"Reuse",accepted:[]},
  {category:"Environment",difficulty:"Medium",question:"What is large-scale tree planting called?",answer:"Afforestation",accepted:[]},
  {category:"Environment",difficulty:"Hard",question:"Which 2015 agreement aims to limit global warming?",answer:"Paris Agreement",accepted:[]},
  {category:"Food",difficulty:"Easy",question:"Which spice comes from the stigma of a crocus flower?",answer:"Saffron",accepted:[]},
  {category:"Food",difficulty:"Medium",question:"What is the main ingredient in guacamole?",answer:"Avocado",accepted:[]},
  {category:"Food",difficulty:"Hard",question:"Which country is widely associated with the origin of pizza?",answer:"Italy",accepted:[]},
  {category:"Food",difficulty:"Easy",question:"What is tofu primarily made from?",answer:"Soybeans",accepted:[]},
  {category:"Food",difficulty:"Medium",question:"Which grain is traditionally used to make risotto?",answer:"Rice",accepted:[]},
  {category:"Food",difficulty:"Hard",question:"What is Japanese vinegared rice often served with seafood called?",answer:"Sushi",accepted:[]},
  {category:"Food",difficulty:"Easy",question:"Which vitamin is abundant in oranges?",answer:"Vitamin C",accepted:[]},
  {category:"Inventions",difficulty:"Medium",question:"Who developed the World Wide Web?",answer:"Tim Berners-Lee",accepted:[]},
  {category:"Inventions",difficulty:"Hard",question:"Which inventor is associated with the practical incandescent light bulb?",answer:"Thomas Edison",accepted:[]},
  {category:"Inventions",difficulty:"Easy",question:"Who invented dynamite?",answer:"Alfred Nobel",accepted:[]},
  {category:"Inventions",difficulty:"Medium",question:"Which brothers made the first successful powered airplane flight?",answer:"Wright brothers",accepted:[]},
  {category:"Inventions",difficulty:"Hard",question:"Who developed the first widely used smallpox vaccine?",answer:"Edward Jenner",accepted:[]},
  {category:"Inventions",difficulty:"Easy",question:"Who is associated with the AC induction motor?",answer:"Nikola Tesla",accepted:[]},
  {category:"Inventions",difficulty:"Medium",question:"Who developed the commercially successful typewriter?",answer:"Christopher Latham Sholes",accepted:[]},
  {category:"Economics",difficulty:"Hard",question:"What is a sustained rise in the overall price level called?",answer:"Inflation",accepted:[]},
  {category:"Economics",difficulty:"Easy",question:"What does GDP stand for?",answer:"Gross Domestic Product",accepted:[]},
  {category:"Economics",difficulty:"Medium",question:"What is a market with only one seller called?",answer:"Monopoly",accepted:[]},
  {category:"Economics",difficulty:"Hard",question:"What is the value of the next best alternative given up called?",answer:"Opportunity cost",accepted:[]},
  {category:"Economics",difficulty:"Easy",question:"What is a tax on imported goods called?",answer:"Tariff",accepted:[]},
  {category:"Economics",difficulty:"Medium",question:"What do central banks adjust to influence borrowing costs?",answer:"Interest rates",accepted:[]},
  {category:"Economics",difficulty:"Hard",question:"What is a general decline in the price level called?",answer:"Deflation",accepted:[]},
  {category:"Human Body",difficulty:"Easy",question:"How many bones are typically in an adult human body?",answer:"206",accepted:[]},
  {category:"Human Body",difficulty:"Medium",question:"Which organs filter blood to produce urine?",answer:"Kidneys",accepted:[]},
  {category:"Human Body",difficulty:"Hard",question:"What is the largest bone in the human body?",answer:"Femur",accepted:[]},
  {category:"Human Body",difficulty:"Easy",question:"Which part of the eye controls incoming light?",answer:"Iris",accepted:[]},
  {category:"Human Body",difficulty:"Medium",question:"What is the kneecap's medical name?",answer:"Patella",accepted:[]},
  {category:"Human Body",difficulty:"Hard",question:"Which blood vessels carry blood away from the heart?",answer:"Arteries",accepted:[]},
  {category:"Human Body",difficulty:"Easy",question:"What are the tiny bones in the middle ear collectively called?",answer:"Ossicles",accepted:[]},
  {category:"World Capitals",difficulty:"Medium",question:"What is the capital of New Zealand?",answer:"Wellington",accepted:[]},
  {category:"World Capitals",difficulty:"Hard",question:"What is the capital of Thailand?",answer:"Bangkok",accepted:[]},
  {category:"World Capitals",difficulty:"Easy",question:"What is the capital of Argentina?",answer:"Buenos Aires",accepted:[]},
  {category:"World Capitals",difficulty:"Medium",question:"What is the capital of Kenya?",answer:"Nairobi",accepted:[]},
  {category:"World Capitals",difficulty:"Hard",question:"What is the capital of Norway?",answer:"Oslo",accepted:[]},
  {category:"World Capitals",difficulty:"Easy",question:"What is the capital of Portugal?",answer:"Lisbon",accepted:[]},
  {category:"World Capitals",difficulty:"Medium",question:"What is the capital of Iceland?",answer:"Reykjavik",accepted:[]},
  {category:"Space Exploration",difficulty:"Hard",question:"Who was the first human in space?",answer:"Yuri Gagarin",accepted:[]},
  {category:"Space Exploration",difficulty:"Easy",question:"What was the first crewed Moon-landing mission called?",answer:"Apollo 11",accepted:[]},
  {category:"Space Exploration",difficulty:"Medium",question:"Which space telescope launched in 1990?",answer:"Hubble Space Telescope",accepted:[]},
  {category:"Space Exploration",difficulty:"Hard",question:"Which probe was first to enter interstellar space?",answer:"Voyager 1",accepted:[]},
  {category:"Space Exploration",difficulty:"Easy",question:"Who was the first person to walk on the Moon?",answer:"Neil Armstrong",accepted:[]},
  {category:"Space Exploration",difficulty:"Medium",question:"Which NASA rover landed on Mars in 2021?",answer:"Perseverance",accepted:[]},
  {category:"Space Exploration",difficulty:"Hard",question:"Which country launched Sputnik 1?",answer:"Soviet Union",accepted:[]}

];
const ACTIVE_QUESTIONS = QUESTIONS.slice(0, 300);

function normalizeAnswer(value) {
  return String(value || "").normalize("NFKC").toLowerCase()
    .replace(/[^a-z0-9]+/g, " ").trim().replace(/\s+/g, " ");
}
function makeBotMessage(id, roomId, text, extra = {}) {
  return {
    id: id(), roomId: String(roomId), userId: "quiz-bot", username: "Quiz bot",
    displayName: "Quiz bot", rank: "BOT", avatar: "/quiz-bot-avatar.webp", system: false, isBot: true, isQuizBot: true,
    bot: "Quiz bot", text, reactions: {}, edited: false, deleted: false,
    pinned: false, time: Date.now(), delivered: true, ...extra
  };
}

function createQuizSystem({ pool, io, db, id }) {
  let timer = null;
  let busy = false;
  // Keep the current round in memory so incorrect guesses never query PostgreSQL.
  let activeQuestionCache = null;
  function chooseQuestion(available){
    const distribution=db.settings?.quiz_difficulty_distribution||{};
    const weights={easy:Math.max(0,Number(distribution.easy??34)),medium:Math.max(0,Number(distribution.medium??33)),hard:Math.max(0,Number(distribution.hard??33))};
    const groups={easy:available.filter(item=>String(item.difficulty).toLowerCase()==="easy"),medium:available.filter(item=>String(item.difficulty).toLowerCase()==="medium"),hard:available.filter(item=>String(item.difficulty).toLowerCase()==="hard")};
    const usable=Object.entries(groups).filter(([key,items])=>items.length&&weights[key]>0);
    if(!usable.length)return available[Math.floor(Math.random()*available.length)];
    const total=usable.reduce((sum,[key])=>sum+weights[key],0);let pick=Math.random()*total;
    for(const [key,items] of usable){pick-=weights[key];if(pick<=0)return items[Math.floor(Math.random()*items.length)];}
    const last=usable[usable.length-1][1];return last[Math.floor(Math.random()*last.length)];
  }

  async function ensureSchema() {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS mc_quiz_state (
        id SMALLINT PRIMARY KEY CHECK (id = 1),
        room_id INTEGER REFERENCES rooms(id) ON DELETE CASCADE,
        active_question_id TEXT,
        question TEXT,
        answer TEXT,
        accepted_answers JSONB NOT NULL DEFAULT '[]'::jsonb,
        category TEXT,
        difficulty TEXT,
        asked_at TIMESTAMPTZ,
        expires_at TIMESTAMPTZ,
        next_question_at TIMESTAMPTZ
      );
      CREATE TABLE IF NOT EXISTS mc_quiz_points_ledger (
        id BIGSERIAL PRIMARY KEY,
        question_id TEXT NOT NULL UNIQUE,
        user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        points INTEGER NOT NULL DEFAULT 15,
        awarded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      CREATE INDEX IF NOT EXISTS mc_quiz_points_user_time_idx
        ON mc_quiz_points_ledger(user_id, awarded_at DESC);
      CREATE INDEX IF NOT EXISTS mc_quiz_points_time_idx
        ON mc_quiz_points_ledger(awarded_at DESC);
      CREATE TABLE IF NOT EXISTS mc_quiz_used_questions (
        normalized_question TEXT PRIMARY KEY,
        question_text TEXT NOT NULL,
        used_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);
    const room = await pool.query("SELECT id FROM rooms WHERE LOWER(name)='quiz room' LIMIT 1");
    if (!room.rowCount) throw new Error("Quiz Room was not created.");
    await pool.query(
      "INSERT INTO mc_quiz_state(id,room_id,next_question_at) VALUES(1,$1,NOW()) ON CONFLICT(id) DO UPDATE SET room_id=EXCLUDED.room_id",
      [room.rows[0].id]
    );
    // If the app restarts mid-round, that question must still count as used.
    await pool.query(
      "INSERT INTO mc_quiz_used_questions(normalized_question,question_text) SELECT LOWER(TRIM(REGEXP_REPLACE(question,'[^a-zA-Z0-9]+',' ','g'))),question FROM mc_quiz_state WHERE id=1 AND question IS NOT NULL ON CONFLICT(normalized_question) DO NOTHING"
    );
  }

  async function saveAndBroadcast(message) {
    await pool.query(
      "INSERT INTO room_messages(id,room_id,user_id,data,created_at) VALUES($1,$2,NULL,$3::jsonb,NOW())",
      [message.id, Number(message.roomId), JSON.stringify(message)]
    );
    db.messages ||= [];
    db.messages.push(message);
    io.to("room:" + message.roomId).emit("message", message);
  }

  async function tick() {
    if (busy) return;
    busy = true;
    try {
      const client = await pool.connect();
      const outbound = [];
      let pendingQuestionCache = null;
      try {
        await client.query("BEGIN");
        const stateResult = await client.query("SELECT * FROM mc_quiz_state WHERE id=1 FOR UPDATE");
        if (!stateResult.rowCount) { await client.query("ROLLBACK"); return; }
        const state = stateResult.rows[0];
        activeQuestionCache = state.active_question_id ? {
          roomId: String(state.room_id),
          activeQuestionId: String(state.active_question_id),
          answer: state.answer,
          acceptedAnswers: Array.isArray(state.accepted_answers) ? state.accepted_answers : [],
          nextQuestionAt: state.next_question_at ? new Date(state.next_question_at).getTime() : 0
        } : null;
        // Pause the quiz clock while Quiz Room has no connected members.
        // The scheduler resumes automatically as soon as someone returns.
        const roomSockets = io.sockets?.adapter?.rooms?.get("room:" + state.room_id);
        if (!roomSockets || roomSockets.size === 0) {
          const pausedUntil = Date.now() + 5000;
          await client.query("UPDATE mc_quiz_state SET next_question_at=NOW()+INTERVAL '5 seconds' WHERE id=1");
          await client.query("COMMIT");
          if (activeQuestionCache) activeQuestionCache.nextQuestionAt = pausedUntil;
          return;
        }
        const now = Date.now();
        const expiresAt = state.expires_at ? new Date(state.expires_at).getTime() : 0;
        const nextAt = state.next_question_at ? new Date(state.next_question_at).getTime() : 0;

        if (nextAt <= now) {
          // Close an unanswered round visibly before starting the next one.
          if (state.active_question_id && state.question && state.answer) {
            outbound.push(makeBotMessage(id, state.room_id,
              "⏰ Time's up! Nobody answered correctly. The correct answer was " + state.answer + ".",
              { quizAnswerReveal: true, quizQuestionId: String(state.active_question_id), quizCorrectAnswer: state.answer }));
          }

          // Durable history prevents repeats even after Render restarts or redeploys.
          const usedResult = await client.query("SELECT normalized_question FROM mc_quiz_used_questions");
          const usedQuestions = new Set(usedResult.rows.map(row => row.normalized_question));
          let available = ACTIVE_QUESTIONS.filter(item => !usedQuestions.has(normalizeAnswer(item.question)));
          // Once all 300 questions have been asked, start a fresh shuffled cycle.
          // The empty-room guard above runs first, so cycles only advance while players are present.
          if (!available.length) {
            await client.query("DELETE FROM mc_quiz_used_questions");
            available = ACTIVE_QUESTIONS.slice();
          }
          {
            const question = chooseQuestion(available);
            await client.query(
              "INSERT INTO mc_quiz_used_questions(normalized_question,question_text) VALUES($1,$2) ON CONFLICT(normalized_question) DO NOTHING",
              [normalizeAnswer(question.question), question.question]
            );
            const questionId = id();
            const askedAt = new Date();
            const intervalSeconds=Math.max(10,Math.min(3600,Number(db.settings?.quiz_question_interval_seconds)||60));
            const next = new Date(now + intervalSeconds * 1000);
            const acceptedAnswers = [question.answer, ...(question.accepted || [])];
            await client.query(
              `UPDATE mc_quiz_state SET active_question_id=$1,question=$2,answer=$3,accepted_answers=$4::jsonb,
               category=$5,difficulty=$6,asked_at=$7,expires_at=$8,next_question_at=$9 WHERE id=1`,
              [questionId, question.question, question.answer, JSON.stringify(acceptedAnswers), question.category, question.difficulty, askedAt, next, next]
            );
            pendingQuestionCache = { roomId: String(state.room_id), activeQuestionId: String(questionId), answer: question.answer, acceptedAnswers, nextQuestionAt: next.getTime() };
            outbound.push(makeBotMessage(id, state.room_id,
              question.question,
              { quizQuestion: true, quizQuestionId: questionId }));
          }
        }
        for (const message of outbound) {
          await client.query(
            "INSERT INTO room_messages(id,room_id,user_id,data,created_at) VALUES($1,$2,NULL,$3::jsonb,NOW())",
            [message.id, Number(message.roomId), JSON.stringify(message)]
          );
        }
        await client.query("COMMIT");
        if (pendingQuestionCache) activeQuestionCache = pendingQuestionCache;
      } catch (error) {
        await client.query("ROLLBACK").catch(() => {});
        throw error;
      } finally { client.release(); }
      for (const message of outbound) {
        db.messages ||= [];
        db.messages.push(message);
        io.to("room:" + message.roomId).emit("message", message);
      }
    } catch (error) {
      console.error("[QUIZ] scheduler failed:", error?.message || error);
    } finally { busy = false; }
  }

  async function handleAnswer(roomId, userId, rawAnswer, user) {
    const state = activeQuestionCache;
    if (!state || state.roomId !== String(roomId) || !(state.nextQuestionAt > Date.now())) return false;
    const accepted = state.acceptedAnswers;
    const guess = normalizeAnswer(rawAnswer);
    if (!guess || !accepted.some(answer => normalizeAnswer(answer) === guess)) return false;

    const client = await pool.connect();
    let won = false;
    let totalPoints = 0;
    try {
      await client.query("BEGIN");
      const claimed = await client.query(
        "UPDATE mc_quiz_state SET active_question_id=NULL,question=NULL,answer=NULL,accepted_answers='[]'::jsonb,category=NULL,difficulty=NULL,asked_at=NULL,expires_at=NULL WHERE id=1 AND active_question_id=$1 AND next_question_at > NOW() RETURNING id",
        [state.activeQuestionId]
      );
      if (claimed.rowCount) {
        const award = await client.query(
          "INSERT INTO mc_quiz_points_ledger(question_id,user_id,points) VALUES($1,$2,$3) ON CONFLICT(question_id) DO NOTHING RETURNING id",
          [state.activeQuestionId, Number(userId), Math.max(1,Math.min(1000,Math.floor(Number(db.settings?.quiz_points_per_correct_answer)||15)))]
        );
        won = award.rowCount === 1;
        if (won) {
          const total = await client.query(
            "SELECT COALESCE(SUM(points),0)::int AS total_points FROM mc_quiz_points_ledger WHERE user_id=$1",
            [Number(userId)]
          );
          totalPoints = Number(total.rows[0]?.total_points || 0);
        }
      }
      await client.query(won ? "COMMIT" : "ROLLBACK");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally { client.release(); }
    if (!won) return false;
    activeQuestionCache = null;

    const winner = String(user?.displayName || user?.username || "A player");
    const message = makeBotMessage(id, roomId,
      "🏆 " + winner + " wins this round! Their total is now " + totalPoints + " Quiz Points. Answer: " + state.answer + ".",
      { quizWinner: true, quizWinnerId: String(userId), quizWinnerDisplayName: winner, quizPointsAwarded: Math.max(1,Math.min(1000,Math.floor(Number(db.settings?.quiz_points_per_correct_answer)||15))) });
    await saveAndBroadcast(message);
    io.emit("quiz:leaderboard-updated", { roomId: String(roomId) });
    return true;
  }

  async function leaderboard(period = "all-time") {
    const where = period === "daily" ? "AND awarded_at >= date_trunc('day', NOW())"
      : period === "weekly" ? "AND awarded_at >= date_trunc('week', NOW())"
      : period === "monthly" ? "AND awarded_at >= date_trunc('month', NOW())" : "";
    const result = await pool.query(
      `SELECT user_id, SUM(points)::int AS points
       FROM mc_quiz_points_ledger WHERE TRUE ${where}
       GROUP BY user_id ORDER BY points DESC, user_id ASC LIMIT 50`
    );
    return result.rows.map(row => {
      const user = (db.users || []).find(item => String(item.id) === String(row.user_id));
      return user ? { id: String(user.id), username: user.username, displayName: user.displayName || user.username,
        avatar: user.avatar || "", rank: user.rank || "MEMBER", points: Number(row.points || 0) } : null;
    }).filter(Boolean);
  }

  async function setUserTotalPoints(userId,totalPoints){
    const targetId=Number(userId),desired=Number(totalPoints);
    if(!Number.isSafeInteger(targetId)||targetId<=0||!Number.isSafeInteger(desired)||desired<0||desired>2147483647)throw new Error("Quiz points must be a whole number between 0 and 2,147,483,647.");
    const client=await pool.connect();
    try{
      await client.query("BEGIN");
      const current=await client.query("SELECT COALESCE(SUM(points),0)::bigint AS total FROM mc_quiz_points_ledger WHERE user_id=$1",[targetId]);
      const before=Number(current.rows[0]?.total||0),delta=desired-before;
      if(delta!==0)await client.query("INSERT INTO mc_quiz_points_ledger(question_id,user_id,points) VALUES($1,$2,$3)",["manual-adjustment:"+id(),targetId,delta]);
      await client.query("COMMIT");
      return {before,total:desired,delta};
    }catch(error){await client.query("ROLLBACK").catch(()=>{});throw error;}
    finally{client.release();}
  }

  async function start() {
    if (timer) clearInterval(timer);
    await tick();
    timer = setInterval(tick, 5000);
    timer.unref?.();
  }

  return { ensureSchema, start, handleAnswer, leaderboard, setUserTotalPoints };
}

module.exports = { createQuizSystem };
