import { connectDB, disconnectDB } from '../config/db.js';
import {
  User,
  BudgetCycle,
  Category,
  Proposal,
  NotificationPreference,
  SystemSetting
} from '../models/index.js';

const MUNICIPAL_AREAS = [
  'Downtown',
  'North Riverside',
  'East Hills',
  'West End',
  'South Park',
  'Harbor View'
];

const CATEGORIES_DATA = [
  {
    name: 'Infrastructure & Roads',
    slug: 'infrastructure-roads',
    description: 'Road repairs, sidewalks, stormwater drainage, and bridge maintenance.',
    icon: 'hammer',
    isActive: true
  },
  {
    name: 'Parks & Recreation',
    slug: 'parks-recreation',
    description: 'Public parks, community playgrounds, sports fields, and urban green spaces.',
    icon: 'trees',
    isActive: true
  },
  {
    name: 'Public Safety',
    slug: 'public-safety',
    description: 'Street lighting, emergency response enhancements, traffic calming, and crosswalks.',
    icon: 'shield',
    isActive: true
  },
  {
    name: 'Environment & Sustainability',
    slug: 'environment-sustainability',
    description: 'Renewable energy, community composting, tree canopy expansion, and water conservation.',
    icon: 'leaf',
    isActive: true
  },
  {
    name: 'Arts & Culture',
    slug: 'arts-culture',
    description: 'Public murals, community theater spaces, cultural festivals, and historic markers.',
    icon: 'palette',
    isActive: true
  },
  {
    name: 'Education & Youth',
    slug: 'education-youth',
    description: 'After-school tutoring centers, STEM labs, youth library resources, and teen clubs.',
    icon: 'graduation-cap',
    isActive: true
  },
  {
    name: 'Health & Wellness',
    slug: 'health-wellness',
    description: 'Free community fitness equipment, mental health support hubs, and mobile clinic stops.',
    icon: 'heart-pulse',
    isActive: true
  },
  {
    name: 'Transportation & Transit',
    slug: 'transportation-transit',
    description: 'Protected bike lanes, bus shelter upgrades, transit accessibility, and EV charging spots.',
    icon: 'bus',
    isActive: true
  }
];

const CITIZEN_NAMES = [
  'Elena Rostova',
  'James Thornton',
  'Amina Yusuf',
  'Carlos Ramirez',
  'Mei-Ling Chen',
  'David O’Connor',
  'Fatima Al-Mansoor',
  'Lucas Silva',
  'Priya Patel',
  'Alexander Brooks',
  'Grace Hopper-Kim',
  'Marcus Washington',
  'Chloe Dubois',
  'Tariq Mahmoud',
  'Sofia Rossi',
  'Liam Gallagher',
  'Ananya Sharma',
  'Benjamin Franklin-Cole',
  'Zoe Kravitz-Vargas',
  'Noah Tanaka'
];

export const seedDatabase = async () => {
  try {
    await connectDB();
    console.log('🌱 Connected to database. Clearing existing collections...');

    // Clear primary collections to ensure idempotent seeding
    await Promise.all([
      User.deleteMany({}),
      BudgetCycle.deleteMany({}),
      Category.deleteMany({}),
      Proposal.deleteMany({}),
      NotificationPreference.deleteMany({}),
      SystemSetting.deleteMany({})
    ]);
    console.log('🧹 Existing collections purged.');

    // 1. Seed Categories
    const categories = await Category.insertMany(CATEGORIES_DATA);
    console.log(`✅ Seeded ${categories.length} categories.`);

    const categoryMap = {};
    categories.forEach((cat) => {
      categoryMap[cat.slug] = cat._id;
    });

    // 2. Seed Admin User
    const adminUser = await User.create({
      name: 'System Administrator',
      email: 'admin@gov.example.org',
      password: 'Password@123',
      role: 'admin',
      phone: '+1-555-0100',
      address: {
        line1: '100 Civic Center Plaza, Suite 400',
        ward: 'Ward 1',
        area: 'Downtown',
        city: 'Metropolis',
        postalCode: '10001',
        geo: { type: 'Point', coordinates: [-74.006, 40.7128] }
      },
      ageGroup: '40-59',
      isResidencyVerified: true,
      status: 'active'
    });
    await NotificationPreference.create({ user: adminUser._id });
    console.log('✅ Seeded 1 Admin user (admin@gov.example.org)');

    // 3. Seed 2 Officials
    const officialsData = [
      {
        name: 'Director Sarah Jenkins',
        email: 'official1@gov.example.org',
        password: 'Password@123',
        role: 'official',
        phone: '+1-555-0101',
        address: {
          line1: '45 Municipal Way',
          ward: 'Ward 2',
          area: 'North Riverside',
          city: 'Metropolis',
          postalCode: '10002',
          geo: { type: 'Point', coordinates: [-74.015, 40.72] }
        },
        ageGroup: '40-59',
        isResidencyVerified: true,
        status: 'active'
      },
      {
        name: 'Chief Planner Marcus Vance',
        email: 'official2@gov.example.org',
        password: 'Password@123',
        role: 'official',
        phone: '+1-555-0102',
        address: {
          line1: '88 Public Works Blvd',
          ward: 'Ward 4',
          area: 'West End',
          city: 'Metropolis',
          postalCode: '10004',
          geo: { type: 'Point', coordinates: [-74.025, 40.715] }
        },
        ageGroup: '25-39',
        isResidencyVerified: true,
        status: 'active'
      }
    ];

    const officials = [];
    for (const off of officialsData) {
      const createdOfficial = await User.create(off);
      await NotificationPreference.create({ user: createdOfficial._id });
      officials.push(createdOfficial);
    }
    console.log(`✅ Seeded ${officials.length} Officials.`);

    // 4. Seed 20 Citizens
    const ageGroups = ['16-24', '25-39', '40-59', '60+'];
    const citizens = [];

    for (let i = 0; i < CITIZEN_NAMES.length; i++) {
      const area = MUNICIPAL_AREAS[i % MUNICIPAL_AREAS.length];
      const wardNum = (i % 6) + 1;
      const isVerified = i < 15; // 15 verified, 5 pending verification

      const citizen = await User.create({
        name: CITIZEN_NAMES[i],
        email: `citizen${i + 1}@example.org`,
        password: 'Password@123',
        role: 'citizen',
        phone: `+1-555-02${String(i).padStart(2, '0')}`,
        address: {
          line1: `${100 + i * 15} Maple Street`,
          ward: `Ward ${wardNum}`,
          area,
          city: 'Metropolis',
          postalCode: `1000${wardNum}`,
          geo: {
            type: 'Point',
            coordinates: [-74.006 + (i * 0.003 - 0.03), 40.7128 + (i * 0.002 - 0.02)]
          }
        },
        ageGroup: ageGroups[i % ageGroups.length],
        isResidencyVerified: isVerified,
        status: 'active'
      });

      await NotificationPreference.create({ user: citizen._id });
      citizens.push(citizen);
    }
    console.log(`✅ Seeded ${citizens.length} Citizens.`);

    // 5. Seed 1 Sample Budget Cycle
    const now = new Date();
    const cycle = await BudgetCycle.create({
      title: 'Fiscal Year 2026 Community Fund',
      fiscalYear: 'FY2026',
      totalBudget: 1500000,
      proposalWindow: {
        start: new Date(now.getTime() - 20 * 24 * 60 * 60 * 1000), // opened 20 days ago
        end: new Date(now.getTime() + 15 * 24 * 60 * 60 * 1000) // closes in 15 days
      },
      reviewWindow: {
        start: new Date(now.getTime() + 16 * 24 * 60 * 60 * 1000),
        end: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000)
      },
      votingWindow: {
        start: new Date(now.getTime() + 31 * 24 * 60 * 60 * 1000),
        end: new Date(now.getTime() + 45 * 24 * 60 * 60 * 1000)
      },
      fundingStart: new Date(now.getTime() + 60 * 24 * 60 * 60 * 1000),
      status: 'proposal_open',
      votingMethod: 'weighted',
      votingConfig: {
        pointsPerVoter: 100,
        maxRankedChoices: 5,
        minCostPerProposal: 5000,
        maxCostPerProposal: 350000
      },
      areas: MUNICIPAL_AREAS,
      createdBy: adminUser._id
    });
    console.log(`✅ Seeded 1 Budget Cycle: "${cycle.title}" (Status: ${cycle.status}).`);

    // 6. Seed 15 Sample Proposals
    const PROPOSALS_DATA = [
      {
        title: 'Solar-Powered Smart Streetlights along East Hills Boulevard',
        description:
          'Install 45 energy-efficient, solar-assisted LED streetlights equipped with pedestrian motion sensors to improve nighttime safety, decrease municipal electricity expenses, and illuminate high-traffic transit corridors.',
        category: categoryMap['infrastructure-roads'],
        estimatedCost: 65000,
        area: 'East Hills',
        tags: ['lighting', 'solar', 'safety', 'energy'],
        status: 'submitted',
        supportersCount: 18,
        aiScore: 92
      },
      {
        title: 'Riverside Community Organic Garden & Composting Hub',
        description:
          'Transform an abandoned 1.2-acre municipal parcel into a cooperative urban garden featuring 60 raised garden beds, rainwater collection cisterns, and a community-wide organic composting drop-off site.',
        category: categoryMap['environment-sustainability'],
        estimatedCost: 38000,
        area: 'North Riverside',
        tags: ['garden', 'sustainability', 'compost', 'community'],
        status: 'submitted',
        supportersCount: 27,
        aiScore: 89
      },
      {
        title: 'Downtown Two-Way Protected Bicycle Corridor',
        description:
          'Construct a physically separated, curb-protected two-way bicycle track connecting the central train station with the waterfront commercial district, reducing car congestion and enhancing cyclist safety.',
        category: categoryMap['transportation-transit'],
        estimatedCost: 185000,
        area: 'Downtown',
        tags: ['transit', 'bike-lane', 'mobility', 'green'],
        status: 'under_review',
        supportersCount: 42,
        aiScore: 95
      },
      {
        title: 'Inclusive Sensory Playground at South Park Meadows',
        description:
          'Equip South Park with ADA-accessible swings, wheelchair-compatible sensory play structures, tactile learning panels, and quiet rest zones for neurodivergent children and families of all abilities.',
        category: categoryMap['parks-recreation'],
        estimatedCost: 95000,
        area: 'South Park',
        tags: ['accessibility', 'parks', 'children', 'inclusion'],
        status: 'approved',
        supportersCount: 35,
        aiScore: 94
      },
      {
        title: 'Youth STEAM Tech Hub & Digital Maker Space',
        description:
          'Outfit the West End Community Library annex with 15 modern workstations, 3D printers, coding robotics kits, and evening mentoring programs for middle and high school students.',
        category: categoryMap['education-youth'],
        estimatedCost: 75000,
        area: 'West End',
        tags: ['youth', 'technology', 'education', 'stem'],
        status: 'submitted',
        supportersCount: 23,
        aiScore: 88
      },
      {
        title: 'Emergency Automated External Defibrillator (AED) Network',
        description:
          'Deploy 25 climate-controlled public-access AED kiosks across high-density pedestrian squares, transit hubs, and recreation parks, paired with community CPR certified training workshops.',
        category: categoryMap['public-safety'],
        estimatedCost: 45000,
        area: 'Downtown',
        tags: ['emergency', 'health', 'safety', 'aed'],
        status: 'approved',
        supportersCount: 31,
        aiScore: 96
      },
      {
        title: 'Harbor View Public Art Murals & Heritage Trail',
        description:
          'Commission local BIPOC artists to create 8 large-scale cultural murals celebrating maritime heritage, accompanied by bilingual QR code audio guides along the historic boardwalk.',
        category: categoryMap['arts-culture'],
        estimatedCost: 28000,
        area: 'Harbor View',
        tags: ['art', 'murals', 'culture', 'heritage'],
        status: 'submitted',
        supportersCount: 14,
        aiScore: 82
      },
      {
        title: 'Community Mobile Preventive Health & Wellness Van',
        description:
          'Fund medical equipment and retrofitting for a municipal mobile health clinic offering free preventative screenings, blood pressure checks, and vaccine distribution in underserved neighborhoods.',
        category: categoryMap['health-wellness'],
        estimatedCost: 140000,
        area: 'West End',
        tags: ['healthcare', 'prevention', 'wellness', 'equity'],
        status: 'under_review',
        supportersCount: 39,
        aiScore: 91
      },
      {
        title: 'Rain Garden & Stormwater Permeable Pavement Project',
        description:
          'Replace 12,000 square feet of asphalt parking lot with bioswales, native drought-tolerant plants, and permeable pavers to mitigate frequent seasonal street flooding in North Riverside.',
        category: categoryMap['environment-sustainability'],
        estimatedCost: 110000,
        area: 'North Riverside',
        tags: ['flood-control', 'stormwater', 'environment', 'infrastructure'],
        status: 'submitted',
        supportersCount: 19,
        aiScore: 87
      },
      {
        title: 'High-Visibility Pedestrian Beacons at School Crosswalks',
        description:
          'Install rapid rectangular flashing beacons (RRFB) and raised crosswalk tables at 6 high-risk intersections surrounding Lincoln Elementary and Roosevelt Middle School.',
        category: categoryMap['public-safety'],
        estimatedCost: 55000,
        area: 'East Hills',
        tags: ['pedestrian', 'school-safety', 'crosswalk', 'traffic'],
        status: 'submitted',
        supportersCount: 29,
        aiScore: 93
      },
      {
        title: 'Harbor View Waterfront Fitness Trail & Calisthenics Park',
        description:
          'Install outdoor weather-resistant pull-up stations, parallel bars, stretching benches, and low-impact seniors exercise zones along the Harbor View coastline path.',
        category: categoryMap['health-wellness'],
        estimatedCost: 32000,
        area: 'Harbor View',
        tags: ['fitness', 'outdoor', 'parks', 'exercise'],
        status: 'submitted',
        supportersCount: 16,
        aiScore: 84
      },
      {
        title: 'Solar Bus Stop Shelters with Real-Time Transit Displays',
        description:
          'Upgrade 10 open bus stops across South Park with weather-protective glass shelters, overhead solar arrays, and electronic e-ink screens displaying live arrival countdowns.',
        category: categoryMap['transportation-transit'],
        estimatedCost: 88000,
        area: 'South Park',
        tags: ['transit', 'bus', 'solar', 'accessibility'],
        status: 'under_review',
        supportersCount: 26,
        aiScore: 90
      },
      {
        title: 'Community Tool Lending Library & Repair Workshop',
        description:
          'Establish an inventory of 250+ household, garden, and carpentry tools available for free borrow by residents, hosted in the Downtown municipal warehouse with monthly DIY repair workshops.',
        category: categoryMap['infrastructure-roads'],
        estimatedCost: 22000,
        area: 'Downtown',
        tags: ['tools', 'diy', 'circular-economy', 'community'],
        status: 'submitted',
        supportersCount: 21,
        aiScore: 86
      },
      {
        title: 'Acoustic Shell for South Park Outdoor Summer Concerts',
        description:
          'Construct an eco-friendly wooden sound shell in South Park Meadow to host free weekly community orchestra performances, youth theater plays, and civic festivals.',
        category: categoryMap['arts-culture'],
        estimatedCost: 68000,
        area: 'South Park',
        tags: ['music', 'arts', 'theater', 'community'],
        status: 'draft',
        supportersCount: 6,
        aiScore: 78
      },
      {
        title: 'West End Community Food Pantry & Refrigerated Locker',
        description:
          'Install a secure, temperature-controlled 24/7 community pantry locker network allowing food banks and local grocery partners to deposit fresh produce and essentials directly for neighborhood pickup.',
        category: categoryMap['health-wellness'],
        estimatedCost: 36000,
        area: 'West End',
        tags: ['food-security', 'pantry', 'health', 'mutual-aid'],
        status: 'draft',
        supportersCount: 11,
        aiScore: 85
      }
    ];

    const proposals = [];
    for (let i = 0; i < PROPOSALS_DATA.length; i++) {
      const p = PROPOSALS_DATA[i];
      const author = citizens[i % citizens.length];

      const createdProposal = await Proposal.create({
        cycle: cycle._id,
        author: author._id,
        title: p.title,
        description: p.description,
        category: p.category,
        estimatedCost: p.estimatedCost,
        location: {
          address: `${100 + i * 20} Civic Road`,
          area: p.area,
          geo: {
            type: 'Point',
            coordinates: [-74.006 + (i * 0.002 - 0.015), 40.7128 + (i * 0.001 - 0.01)]
          }
        },
        status: p.status,
        tags: p.tags,
        supportersCount: p.supportersCount,
        aiMeta: {
          suggestedCategory: p.category,
          qualityScore: p.aiScore,
          summary: p.description.slice(0, 120) + '...',
          detectedKeywords: p.tags
        },
        history: [
          {
            status: 'draft',
            by: author._id,
            at: new Date(now.getTime() - 15 * 24 * 60 * 60 * 1000),
            note: 'Initial draft created by citizen author.'
          },
          ...(p.status !== 'draft'
            ? [
                {
                  status: 'submitted',
                  by: author._id,
                  at: new Date(now.getTime() - 10 * 24 * 60 * 60 * 1000),
                  note: 'Proposal officially submitted for review.'
                }
              ]
            : []),
          ...(p.status === 'under_review' || p.status === 'approved'
            ? [
                {
                  status: 'under_review',
                  by: officials[0]._id,
                  at: new Date(now.getTime() - 5 * 24 * 60 * 60 * 1000),
                  note: 'Assigned to technical committee for feasibility review.'
                }
              ]
            : []),
          ...(p.status === 'approved'
            ? [
                {
                  status: 'approved',
                  by: officials[1]._id,
                  at: new Date(now.getTime() - 1 * 24 * 60 * 60 * 1000),
                  note: 'Technical and legal reviews cleared.'
                }
              ]
            : [])
        ]
      });

      proposals.push(createdProposal);
    }
    console.log(`✅ Seeded ${proposals.length} Proposals.`);

    // 7. Seed System Settings
    await SystemSetting.create([
      {
        key: 'platform_name',
        value: 'Metropolis Participatory Budgeting Portal',
        description: 'Public title of the municipal budgeting portal'
      },
      {
        key: 'allow_public_proposal_browsing',
        value: true,
        description: 'Whether unauthenticated visitors can browse submitted proposals'
      },
      {
        key: 'ai_moderation_enabled',
        value: true,
        description: 'Automated AI content screening on proposals and public comments'
      },
      {
        key: 'identityTemplateRetentionDays',
        value: 730,
        description: 'Maximum age in days for stored encrypted face verification templates'
      }
    ]);
    console.log('✅ Seeded SystemSettings.');

    console.log('\n========================================================');
    console.log('🎉 Database seeding completed successfully!');
    console.log('  Admin:     admin@gov.example.org / Password@123');
    console.log('  Officials: official1@gov.example.org, official2@gov.example.org / Password@123');
    console.log('  Citizens:  citizen1@example.org .. citizen20@example.org / Password@123');
    console.log('========================================================\n');
  } catch (error) {
    console.error('❌ Database seeding failed:', error);
    throw error;
  }
};

// Execute directly if run as a script
if (process.argv[1]?.endsWith('seed.js')) {
  seedDatabase()
    .then(async () => {
      await disconnectDB();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error(err);
      await disconnectDB();
      process.exit(1);
    });
}
